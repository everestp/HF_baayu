
import { configDotenv } from "dotenv";
import QRCode from "qrcode";
import logger from "../../config/logger.config";

import { NodeLatestRepository } from "../../repositories/nodeLatest.repository";
import { WhatsAppPaymentRepository } from "../../repositories/whatsapp/whatsappPayment.repository";
import { WhatsAppUserRepository } from "../../repositories/whatsapp/whatsappUser.repository";

import { LLMService } from "../../service/llm.service";
import { serverConfig } from "../../config";
import { nanoid } from "nanoid";

configDotenv();

const FREE_DAILY_LIMIT = 3;
const PAYMENT_AMOUNT = 10;
const PREMIUM_REQUESTS = 100;
const NEARBY_RADIUS_KM = 10;
const EARTH_RADIUS_KM = 6371;

type Coordinates = {
  lat: number;
  lng: number;
};

type NearbyNode = {
  distanceKm: number;
  locationName: string;
  nodeId: string;
  [key: string]: any;
};

export interface AskResult {
  type: "answer" | "payment_required" | "error";
  text?: string;
  qrBuffer?: Buffer;
  paymentId?: string;
  walletAddress?: string;
}

export class WhatsAppService {
  private readonly locationCache = new Map<string, string>();
  private lastGeocodeRequest = 0;

  constructor(
    private readonly llmService: LLMService,
    private readonly whatsappUserRepo: WhatsAppUserRepository,
    private readonly nodeRepo: NodeLatestRepository,
    private readonly whatsappPaymentRepo: WhatsAppPaymentRepository
  ) {}

  // ───────────────── USER ─────────────────

  private async getUser(whatsappId: string) {
    return this.whatsappUserRepo.findByWhatsAppId(whatsappId);
  }

  async hasLocation(whatsappId: string): Promise<boolean> {
    const user = await this.getUser(whatsappId);

    // Zero is a valid coordinate, so don't use a truthy check.
    return (
      user?.location?.lat != null &&
      user?.location?.lng != null
    );
  }

  // ───────────────── DISTANCE ─────────────────

  private calculateDistance(
    from: Coordinates,
    to: Coordinates
  ): number {
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

    const lat1 = toRadians(from.lat);
    const lat2 = toRadians(to.lat);
    const deltaLat = toRadians(to.lat - from.lat);
    const deltaLng = toRadians(to.lng - from.lng);

    const a =
      Math.sin(deltaLat / 2) ** 2 +
      Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLng / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return EARTH_RADIUS_KM * c;
  }

  // Support common coordinate formats returned by MongoDB node documents.
  private getNodeCoordinates(node: any): Coordinates | null {
    const lat =
      node?.latitude ??
      node?.lat ??
      node?.location?.lat ??
      node?.coordinates?.lat;

    const lng =
      node?.longitude ??
      node?.lng ??
      node?.location?.lng ??
      node?.coordinates?.lng;

    if (lat != null && lng != null) {
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);

      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= -90 &&
        parsedLat <= 90 &&
        parsedLng >= -180 &&
        parsedLng <= 180
      ) {
        return { lat: parsedLat, lng: parsedLng };
      }
    }

    // MongoDB GeoJSON uses [longitude, latitude].
    const geoJsonCoordinates = node?.location?.coordinates ??
      node?.geoLocation?.coordinates;

    if (
      Array.isArray(geoJsonCoordinates) &&
      geoJsonCoordinates.length >= 2
    ) {
      const parsedLng = Number(geoJsonCoordinates[0]);
      const parsedLat = Number(geoJsonCoordinates[1]);

      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= -90 &&
        parsedLat <= 90 &&
        parsedLng >= -180 &&
        parsedLng <= 180
      ) {
        return { lat: parsedLat, lng: parsedLng };
      }
    }

    return null;
  }

  private getNodeId(node: any): string {
    return String(
      node?.nodeId ??
      node?.node_id ??
      node?.deviceId ??
      node?.sensorId ??
      node?._id ??
      "Unknown node"
    );
  }

  // ───────────────── LOCATION LOOKUP ─────────────────

  private async resolveLocation(
    lat: number,
    lng: number
  ): Promise<string> {
    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    const cached = this.locationCache.get(cacheKey);
    if (cached) return cached;

    try {
      // Respect the public Nominatim service's request interval.
      const elapsed = Date.now() - this.lastGeocodeRequest;
      const delay = Math.max(0, 1100 - elapsed);

      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      this.lastGeocodeRequest = Date.now();

      const url =
        `https://nominatim.openstreetmap.org/reverse` +
        `?format=jsonv2&lat=${encodeURIComponent(lat)}` +
        `&lon=${encodeURIComponent(lng)}`;

      const response = await fetch(url, {
        headers: {
          "User-Agent":
            process.env.NOMINATIM_USER_AGENT ||
            "BaayuWhatsAppBot/1.0",
        },
      });

      if (!response.ok) {
        throw new Error(`Nominatim returned ${response.status}`);
      }

      const data = await response.json() as {
        address?: Record<string, string>;
      };

      const address = data.address ?? {};

      const locality =
        address.neighbourhood ||
        address.suburb ||
        address.village ||
        address.town ||
        address.city ||
        address.municipality ||
        address.county ||
        address.state_district ||
        address.state;

      const result = locality || "Location unavailable";

      // Keep the cache bounded for long-running bot processes.
      if (this.locationCache.size >= 500) {
        const oldestKey = this.locationCache.keys().next().value;
        if (oldestKey) this.locationCache.delete(oldestKey);
      }

      this.locationCache.set(cacheKey, result);

      return result;
    } catch (error) {
      logger.warn("Reverse geocoding failed", {
        lat,
        lng,
        error,
      });

      return "Location unavailable";
    }
  }

  // ───────────────── NODES ─────────────────

  async getAvailableNodes(
    whatsappId: string
  ): Promise<NearbyNode[]> {
    const user = await this.getUser(whatsappId);

    if (
      user?.location?.lat == null ||
      user?.location?.lng == null
    ) {
      return [];
    }

    const userCoordinates: Coordinates = {
      lat: Number(user.location.lat),
      lng: Number(user.location.lng),
    };

    if (
      !Number.isFinite(userCoordinates.lat) ||
      !Number.isFinite(userCoordinates.lng)
    ) {
      return [];
    }

    // Reuse the existing repository's nearby-node query.
    const nodes = await this.nodeRepo.findNearby(
      userCoordinates.lat,
      userCoordinates.lng,
      NEARBY_RADIUS_KM
    );

    const nearbyNodes: NearbyNode[] = [];

    for (const node of nodes as any[]) {
      const coordinates = this.getNodeCoordinates(node);

      if (!coordinates) continue;

      const distanceKm = this.calculateDistance(
        userCoordinates,
        coordinates
      );

      if (distanceKm > NEARBY_RADIUS_KM) continue;

      const existingLocation =
        node?.locality ??
        node?.locationName ??
        node?.city ??
        node?.address;

      const locationName =
        typeof existingLocation === "string" && existingLocation.trim()
          ? existingLocation.trim()
          : await this.resolveLocation(
              coordinates.lat,
              coordinates.lng
            );

      nearbyNodes.push({
        ...node,
        nodeId: this.getNodeId(node),
        distanceKm,
        locationName,
      });
    }

    // Show the closest sensor first.
    return nearbyNodes.sort(
      (a, b) => a.distanceKm - b.distanceKm
    );
  }

  async getNearbyNodesMessage(
    whatsappId: string
  ): Promise<string> {
    const hasSavedLocation = await this.hasLocation(whatsappId);

    if (!hasSavedLocation) {
      return (
        "📍 You haven't shared your location yet.\n\n" +
        "Please send your location first:\n" +
        "Tap 📎 → Location → Send Your Current Location"
      );
    }

    const nodes = await this.getAvailableNodes(whatsappId);

    if (!nodes.length) {
      return (
        "📡 No nearby sensor nodes were found.\n\n" +
        `Search radius: ${NEARBY_RADIUS_KM} km\n` +
        "Try updating your location and check again."
      );
    }

    const nodeLines = nodes.map((node, index) => {
      const distance =
        node.distanceKm < 1
          ? `${Math.round(node.distanceKm * 1000)} m`
          : `${node.distanceKm.toFixed(2)} km`;

      return (
        `${index + 1}. 📍 ${node.locationName}\n` +
        `   Node: ${node.nodeId}\n` +
        `   Distance: ${distance}`
      );
    });

    return (
      "📡 *Nearby Sensor Nodes*\n\n" +
      nodeLines.join("\n\n") +
      "\n\n━━━━━━━━━━━━━━━━━━\n" +
      `🟢 Available Nodes: ${nodes.length}\n` +
      `📍 Search Radius: ${NEARBY_RADIUS_KM} km`
    );
  }

  // ───────────────── HELP ─────────────────

  getHelpMessage(): string {
    return (
      "🌿 *Baayu Network — Help*\n\n" +
      "I help you explore nearby environmental sensors and understand air quality.\n\n" +
      "*Available commands*\n\n" +
      "🚀 /start — Start or restart the bot\n" +
      "❓ /help — Show this help message\n" +
      "📡 /node — Find nearby sensor nodes\n" +
      "📍 /location — Check your saved location\n\n" +
      "*How to get started*\n" +
      "1. Share your current location.\n" +
      "2. Use /node to find nearby sensors.\n" +
      "3. Ask me questions about air quality and your environment.\n\n" +
      "You can also send any environmental question as a normal message."
    );
  }

  async getLocationMessage(whatsappId: string): Promise<string> {
    const user = await this.getUser(whatsappId);

    if (
      user?.location?.lat == null ||
      user?.location?.lng == null
    ) {
      return (
        "📍 No saved location found.\n\n" +
        "Share your current location using:\n" +
        "Tap 📎 → Location → Send Your Current Location"
      );
    }

    return (
      "📍 *Your saved location*\n\n" +
      `Latitude: ${user.location.lat}\n` +
      `Longitude: ${user.location.lng}\n\n` +
      "To update it, share your current location again."
    );
  }

  // ───────────────── START ─────────────────

  async handleStart(
    whatsappId: string,
    username?: string
  ): Promise<{ text: string; askLocation: boolean }> {
    let user = await this.getUser(whatsappId);

    if (!user) {
      user = await this.whatsappUserRepo.create({
        whatsappId,
        username,
      });

      logger.info(`New WhatsApp user: ${whatsappId}`);
    }

    const askLocation =
      user?.location?.lat == null ||
      user?.location?.lng == null;

    return {
      text: askLocation
        ? (
            "*Baayu Network*\n\n" +
            "Real-time environmental monitoring assistant.\n\n" +
            "Share your location to:\n" +
            "• Find nearby sensors\n" +
            "• Analyze AQI, CO₂, PM2.5\n" +
            "• Get environmental insights and health tips\n\n" +
            "Send /help to see available commands."
          )
        : (
            `*Welcome back${username ? ` ${username}` : ""}*\n\n` +
            "How can I help you with air quality today?\n\n" +
            "Use /node to find nearby sensors or /help for commands."
          ),
      askLocation,
    };
  }

  // ───────────────── LOCATION ─────────────────

  async saveLocation(
    whatsappId: string,
    lat: number,
    lng: number
  ): Promise<string> {
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return "That location is invalid. Please share your current location again.";
    }

    await this.whatsappUserRepo.updateLocation(
      whatsappId,
      lat,
      lng
    );

    const nearby = await this.getAvailableNodes(whatsappId);

    return (
      "✅ *Location updated successfully.*\n\n" +
      `📡 Nearby nodes: ${nearby.length}\n` +
      `📍 Search radius: ${NEARBY_RADIUS_KM} km\n\n` +
      "Use /node to see nearby sensors.\n" +
      "You can now ask me environmental questions."
    );
  }

  // ───────────────── MAIN AI ─────────────────

  async handleUserMessage(
    whatsappId: string,
    userText: string
  ): Promise<AskResult> {
    const user = await this.getUser(whatsappId);

    if (!user) {
      return {
        type: "error",
        text: "Please send /start first.",
      };
    }

    if (
      user.location?.lat == null ||
      user.location?.lng == null
    ) {
      return {
        type: "answer",
        text: "Please share your location first using the attachment button.",
      };
    }

    const allowed = await this.checkUsage(user);

    if (!allowed) {
      return this.buildPaymentResponse(whatsappId);
    }

    const nearbyNodes = await this.nodeRepo.findNearby(
      user.location.lat,
      user.location.lng,
      NEARBY_RADIUS_KM
    );

    if (!nearbyNodes.length) {
      return {
        type: "answer",
        text: "No nearby environmental sensors are currently available in your area.",
      };
    }

    const prompt = this.buildPrompt(
      userText,
      user.location,
      nearbyNodes.slice(0, 3)
    );

    try {
      const answer = await this.llmService.ask(prompt);

      return {
        type: "answer",
        text: answer,
      };
    } catch (err) {
      logger.error("LLM Error", err);

      return {
        type: "error",
        text: "Environmental AI service unavailable.",
      };
    }
  }

  // ───────────────── USAGE ─────────────────

  private async checkUsage(user: any): Promise<boolean> {
    if (user.isPremium) {
      if (user.remainingRequests <= 0) return false;

      await this.whatsappUserRepo.decrementRequests(
        user.whatsappId
      );

      return true;
    }

    const today = new Date().toDateString();

    const lastReset = user.lastDailyReset
      ? new Date(user.lastDailyReset).toDateString()
      : null;

    const todayUsage =
      lastReset === today ? user.dailyUsage || 0 : 0;

    if (todayUsage >= FREE_DAILY_LIMIT) return false;

    await this.whatsappUserRepo.incrementDailyUsage(
      user.whatsappId,
      lastReset !== today
    );

    return true;
  }

  // ───────────────── PAYMENT ─────────────────

  private async buildPaymentResponse(
    whatsappId: string
  ): Promise<AskResult> {
    const treasury = serverConfig.SOLANA_TREASURY_WALLET!;
    const mint = serverConfig.BREEZO_TOKEN_MINT!;

    let payment =
      await this.whatsappPaymentRepo.findPendingByUserId(
        whatsappId
      );

    if (!payment) {
      const paymentId = nanoid(10);

      payment = await this.whatsappPaymentRepo.create({
        paymentId,
        userId: whatsappId,
        amount: PAYMENT_AMOUNT,
        memo: paymentId,
        walletAddress: treasury,
        tokenMint: mint,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
    }

    const paymentId = payment.paymentId;

    const solanaPayUrl =
      `solana:${treasury}?amount=${PAYMENT_AMOUNT}` +
      `&spl-token=${mint}&memo=${encodeURIComponent(paymentId)}`;

    const qrBuffer = await QRCode.toBuffer(
      solanaPayUrl,
      { width: 320 }
    );

    return {
      type: "payment_required",
      text:
        "*Daily limit reached.*\n\n" +
        "Upgrade to premium:\n" +
        `• ${PREMIUM_REQUESTS} AI requests\n` +
        "• Multi-sensor insights\n\n" +
        `*Amount:* ${PAYMENT_AMOUNT} tokens\n` +
        `*Memo:* ${paymentId}\n\n` +
        "Scan the QR code to pay via Phantom/Solflare.",
      qrBuffer,
      paymentId,
      walletAddress: treasury,
    };
  }

  // ───────────────── AI PROMPT ─────────────────

  private buildPrompt(
    userText: string,
    location: any,
    nodes: any[]
  ): string {
    const sensors = nodes
      .slice(0, 3)
      .map((node, index) =>
        `N${index + 1}:AQI:${node.aqi ?? "?"},` +
        `Lvl:${node.aqiLevel ?? "?"},` +
        `PM2.5:${node.pm25 ?? "?"},` +
        `T:${node.temperature ?? "?"}C,` +
        `H:${node.humidity ?? "?"},` +
        `Seen:${node.lastSeen ? new Date(node.lastSeen).toISOString() : "?"}`
      )
      .join("\n");

    return `Role: Baayu AI.
Loc: ${location.lat},${location.lng}
Sensors:
${sensors}

User: "${userText.trim()}"

Response Logic:
1. SOCIAL (Greetings, thanks, ok, bye):
- Max 15 words. Friendly.
- CRITICAL: IGNORE all sensor data. Do NOT mention AQI, air, or environment.

2. ENVIRONMENTAL (Questions on safety, "can I go out", air, weather, health):
- Max 70 words. Professional.
- MUST use sensor data to advise on safety.
- Mention AQI, PM2.5, Temp, Humidity.

Strict Rules:
- Plain text only. No markdown, no emojis.
- Only return the final response text.`;
  }
}
