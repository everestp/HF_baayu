
import { Bot, session, InputFile } from "grammy";
import { BotContext, SessionData } from "./telegram.context";
import { TelegramService } from "./telegram.service";
import logger from "../../config/logger.config";
import { serverConfig } from "../../config";
import { IUserNotifier } from "../../service/payment.poller.service";

const NEARBY_RADIUS_KM = 10;

type NominatimResponse = {
  address?: {
    hamlet?: string;
    village?: string;
    neighbourhood?: string;
    suburb?: string;
    residential?: string;
    quarter?: string;
    road?: string;
  };
};

type Coordinates = {
  lat: number;
  lng: number;
};

export class TelegramBot implements IUserNotifier {
  private readonly bot: Bot<BotContext>;

  private readonly locationCache = new Map<string, string>();
  private lastGeocodeRequest = 0;

  constructor(private readonly telegramService: TelegramService) {
    const token = serverConfig.TELEGRAM_BOT_TOKEN;

    if (!token) {
      throw new Error("Missing TELEGRAM_BOT_TOKEN env variable");
    }

    this.bot = new Bot<BotContext>(token);

    this.registerMiddleware();
    this.registerHandlers();
  }

  // ───────────────── Middleware ─────────────────

  private registerMiddleware(): void {
    this.bot.use(
      session<SessionData, BotContext>({
        initial: () => ({
          awaitingLocation: false,
          locationAsked: false,
        }),
      })
    );

    this.bot.catch((err) => {
      logger.error("Bot error", { error: err.error });
    });
  }

  // ───────────────── Handlers ─────────────────

  private registerHandlers(): void {
    this.bot.command("start", (ctx) => this.onStart(ctx));
    this.bot.command("help", (ctx) => this.onHelp(ctx));
    this.bot.command("node", (ctx) => this.onNode(ctx));
    this.bot.command("location", (ctx) => this.onLocationCommand(ctx));

    this.bot.on("message:location", (ctx) => this.onLocation(ctx));
    this.bot.on("message:text", (ctx) => this.onText(ctx));
  }

  // ───────────────── Location Keyboard ─────────────────

  private locationKeyboard() {
    return {
      keyboard: [
        [{ text: "📍 Share My Location", request_location: true }],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    };
  }

  private async showLocationPrompt(
    ctx: BotContext,
    message: string
  ): Promise<void> {
    await ctx.reply(message, {
      reply_markup: this.locationKeyboard(),
    });
  }

  // ───────────────── Distance Calculation ─────────────────

  private calculateDistance(
    user: Coordinates,
    node: Coordinates
  ): number {
    const EARTH_RADIUS_KM = 6371;

    const toRadians = (degrees: number) =>
      (degrees * Math.PI) / 180;

    const latDifference = toRadians(node.lat - user.lat);
    const lngDifference = toRadians(node.lng - user.lng);

    const a =
      Math.sin(latDifference / 2) ** 2 +
      Math.cos(toRadians(user.lat)) *
        Math.cos(toRadians(node.lat)) *
        Math.sin(lngDifference / 2) ** 2;

    const c = 2 * Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    );

    return EARTH_RADIUS_KM * c;
  }

  // ───────────────── Reverse Geocoding ─────────────────

  private async resolveLocation(
    lat: number,
    lng: number
  ): Promise<string> {
    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    const cached = this.locationCache.get(cacheKey);
    if (cached) return cached;

    try {
      // Keep requests spaced out to respect Nominatim's public API policy.
      const elapsed = Date.now() - this.lastGeocodeRequest;

      if (elapsed < 1100) {
        await new Promise((resolve) =>
          setTimeout(resolve, 1100 - elapsed)
        );
      }

      this.lastGeocodeRequest = Date.now();

      const url = new URL(
        "https://nominatim.openstreetmap.org/reverse"
      );

      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("lat", String(lat));
      url.searchParams.set("lon", String(lng));
      url.searchParams.set("zoom", "18");
      url.searchParams.set("addressdetails", "1");
      url.searchParams.set("accept-language", "en");

      const response = await fetch(url, {
        headers: {
          "User-Agent": "BaayuNetwork/1.0",
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        throw new Error(`Nominatim error: ${response.status}`);
      }

      const data = (await response.json()) as NominatimResponse;
      const address = data.address;

      const locality =
        address?.hamlet ||
        address?.village ||
        address?.neighbourhood ||
        address?.suburb ||
        address?.residential ||
        address?.quarter ||
        address?.road ||
        "Location unavailable";

      this.locationCache.set(cacheKey, locality);

      return locality;
    } catch (error) {
      logger.error("Location resolution failed", {
        lat,
        lng,
        error,
      });

      return "Location unavailable";
    }
  }

  // ───────────────── /start ─────────────────

  private async onStart(ctx: BotContext): Promise<void> {
    const telegramId = String(ctx.from?.id);
    const username = ctx.from?.username;

    const { text, askLocation } =
      await this.telegramService.handleStart(
        telegramId,
        username
      );

    await ctx.reply(
      `${text}\n\nUse /help to see available commands.`,
      { parse_mode: "Markdown" }
    );

    if (askLocation && !ctx.session.locationAsked) {
      ctx.session.locationAsked = true;
      ctx.session.awaitingLocation = true;

      await this.showLocationPrompt(
        ctx,
        "📍 Please share your location to continue:"
      );
    }
  }

  // ───────────────── /help ─────────────────

  private async onHelp(ctx: BotContext): Promise<void> {
    await ctx.reply(
      `📌 *Available Commands*\n\n` +
        `/start - Start bot\n` +
        `/help - Show commands\n` +
        `/node - Show available nearby nodes\n` +
        `/location - Share or update location`,
      { parse_mode: "Markdown" }
    );
  }

  // ───────────────── /node ─────────────────

  private async onNode(ctx: BotContext): Promise<void> {
    const telegramId = String(ctx.from?.id);

    await ctx.replyWithChatAction("typing");

    // Fetch the user's saved GPS coordinates.
    const userLocation =
      await this.telegramService.getUserLocation(telegramId);

    if (
      !userLocation ||
      userLocation.lat == null ||
      userLocation.lng == null
    ) {
      await ctx.reply(
        "📍 Please share your location first using /location."
      );
      return;
    }

    // The service should return nodes within the configured search radius.
    const nodes =
      await this.telegramService.getAvailableNodes(telegramId);

    if (!nodes || nodes.length === 0) {
      await ctx.reply(
        `📡 Available Nearby Nodes\n\n` +
          `No active nodes found near your location.\n\n` +
          `📍 Search Radius: ${NEARBY_RADIUS_KM} km`
      );
      return;
    }

    // Calculate distances and resolve localities.
    const nodeDetails: {
      nodeId: string;
      locality: string;
      distance: number;
    }[] = [];

    // Resolve sequentially to avoid sending simultaneous geocoding requests.
    for (const node of nodes) {
      if (
        node.location?.lat == null ||
        node.location?.lng == null
      ) {
        logger.warn("Skipping node without valid coordinates", {
          nodeId: node.nodeId,
        });

        continue;
      }

      const distance = this.calculateDistance(
        userLocation,
        {
          lat: node.location.lat,
          lng: node.location.lng,
        }
      );

      const locality = await this.resolveLocation(
        node.location.lat,
        node.location.lng
      );

      nodeDetails.push({
        nodeId: node.nodeId,
        locality,
        distance,
      });
    }

    if (nodeDetails.length === 0) {
      await ctx.reply(
        `📡 Available Nearby Nodes\n\n` +
          `No nodes with valid location coordinates were found.\n\n` +
          `📍 Search Radius: ${NEARBY_RADIUS_KM} km`
      );
      return;
    }

    // Show the nearest nodes first.
    nodeDetails.sort((a, b) => a.distance - b.distance);

    const nodeLines = nodeDetails.map(
      (node) =>
        `📍 ${node.locality} — ${node.nodeId}\n` +
        `   📏 ${node.distance.toFixed(2)} km away`
    );

    const message =
      `📡 Available Nearby Nodes\n\n` +
      `${nodeLines.join("\n\n")}\n\n` +
      `━━━━━━━━━━━━━━\n` +
      `🟢 Active Nodes: ${nodeDetails.length}\n` +
      `📍 Search Radius: ${NEARBY_RADIUS_KM} km`;

    // Plain text avoids Markdown parsing problems with external locality names.
    await ctx.reply(message);
  }

  // ───────────────── /location ─────────────────

  private async onLocationCommand(ctx: BotContext): Promise<void> {
    const telegramId = String(ctx.from?.id);

    const hasLocation =
      await this.telegramService.hasLocation?.(telegramId);

    if (!hasLocation) {
      ctx.session.awaitingLocation = true;

      await this.showLocationPrompt(
        ctx,
        "📍 Please share your location:"
      );
    } else {
      await ctx.reply(
        "📍 Your location is already saved. You can update it anytime by sharing again."
      );

      await this.showLocationPrompt(
        ctx,
        "Want to update it? Share again below 👇"
      );
    }
  }

  // ───────────────── Location Message ─────────────────

  private async onLocation(ctx: BotContext): Promise<void> {
    const location = ctx.message?.location;

    if (!location) return;

    const telegramId = String(ctx.from?.id);

    const reply = await this.telegramService.saveLocation(
      telegramId,
      location.latitude,
      location.longitude
    );

    ctx.session.awaitingLocation = false;

    await ctx.reply(reply, {
      parse_mode: "Markdown",
      reply_markup: { remove_keyboard: true },
    });
  }

  // ───────────────── Text Handler ─────────────────

  private async onText(ctx: BotContext): Promise<void> {
    const telegramId = String(ctx.from?.id);
    const text = ctx.message?.text ?? "";

    if (text.startsWith("/")) return;

    await ctx.replyWithChatAction("typing");

    const result = await this.telegramService.handleUserMessage(
      telegramId,
      text
    );

    switch (result.type) {
      case "answer":
      case "error":
        await ctx.reply(result.text!, {
          parse_mode: "Markdown",
        });
        break;

      case "payment_required":
        await ctx.reply(result.text!, {
          parse_mode: "Markdown",
        });

        if (result.qrBuffer) {
          await ctx.replyWithPhoto(
            new InputFile(result.qrBuffer, "payment_qr.png"),
            {
              caption: `💳 Scan to pay\nMemo: \`${result.paymentId}\``,
              parse_mode: "Markdown",
            }
          );
        }

        if (result.text?.includes("location")) {
          ctx.session.awaitingLocation = true;

          await this.showLocationPrompt(
            ctx,
            "📍 Please share your location to continue:"
          );
        }

        break;
    }
  }

  // ───────────────── Lifecycle ─────────────────

  async startPolling(): Promise<void> {
    logger.info("Bot starting...");
    await this.bot.start();
  }

  async handleWebhookUpdate(update: unknown): Promise<void> {
    await this.bot.handleUpdate(update as any);
  }

  async setWebhook(url: string): Promise<void> {
    await this.bot.api.setWebhook(url);
    logger.info(`Webhook set: ${url}`);
  }

  async deleteWebhook(): Promise<void> {
    await this.bot.api.deleteWebhook();
  }

  async sendMessage(
    chatId: string | number,
    text: string
  ): Promise<void> {
    try {
      await this.bot.api.sendMessage(chatId, text, {
        parse_mode: "Markdown",
      });
    } catch (err) {
      logger.error("Send message failed", { chatId, err });
    }
  }
}
