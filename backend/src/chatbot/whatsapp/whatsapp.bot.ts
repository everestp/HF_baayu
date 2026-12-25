
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  proto,
  useMultiFileAuthState,
  WASocket,
} from "@whiskeysockets/baileys";

import { Boom } from "@hapi/boom";
import pino from "pino";
import path from "path";
import fs from "fs";
import qrcode from "qrcode-terminal";

import {
  WhatsAppContext,
  WhatsAppSessionData,
} from "./whatsapp.context";

import { WhatsAppService } from "./whatsapp.service";
import { IUserNotifier } from "../../service/payment.poller.service";
import logger from "../../config/logger.config";

export class WhatsAppBot implements IUserNotifier {
  private socket: WASocket | null = null;

  private readonly sessions = new Map<
    string,
    WhatsAppSessionData
  >();

  private readonly authDir: string;
  private reconnecting = false;

  constructor(
    private readonly whatsappService: WhatsAppService,
    authDir = path.resolve(process.cwd(), ".whatsapp_auth")
  ) {
    this.authDir = authDir;

    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }
  }

  // ───────────────── SESSION ─────────────────

  private getSession(jid: string): WhatsAppSessionData {
    if (!this.sessions.has(jid)) {
      this.sessions.set(jid, {
        awaitingLocation: false,
        locationAsked: false,
      });
    }

    return this.sessions.get(jid)!;
  }

  // ───────────────── LIFECYCLE ─────────────────

  async startPolling(): Promise<void> {
    logger.info("Starting WhatsApp bot...");
    await this.connect();
  }

  private async connect(): Promise<void> {
    const { state, saveCreds } =
      await useMultiFileAuthState(this.authDir);

    const { version } = await fetchLatestBaileysVersion();

    this.socket = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: true,
    });

    this.socket.ev.on("creds.update", saveCreds);

    this.socket.ev.on("connection.update", (update) => {
      this.onConnectionUpdate(update);
    });

    this.socket.ev.on(
      "messages.upsert",
      async ({ messages, type }) => {
        if (type !== "notify") return;

        for (const message of messages) {
          await this.dispatch(message).catch((error) => {
            logger.error("WhatsApp message handling failed", {
              error,
            });
          });
        }
      }
    );
  }

  // ───────────────── CONNECTION ─────────────────

  private onConnectionUpdate(update: any): void {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("\n==============================");
      console.log("📱 SCAN WHATSAPP QR:");
      console.log("==============================\n");

      qrcode.generate(qr, { small: true });

      console.log("\n==============================");
    }

    if (connection === "open") {
      this.reconnecting = false;
      logger.info("WhatsApp connected successfully");
    }

    if (connection === "close") {
      const code = (lastDisconnect?.error as Boom)
        ?.output?.statusCode;

      const shouldReconnect =
        code !== DisconnectReason.loggedOut;

      logger.warn(
        `WhatsApp disconnected. Code: ${code}. Reconnect: ${shouldReconnect}`
      );

      if (shouldReconnect && !this.reconnecting) {
        this.reconnecting = true;

        setTimeout(() => {
          this.connect()
            .catch((error) => {
              this.reconnecting = false;
              logger.error("WhatsApp reconnect failed", {
                error,
              });
            });
        }, 3000);
      } else if (!shouldReconnect) {
        logger.error(
          "WhatsApp logged out. Delete the auth folder and scan a new QR code."
        );
      }
    }
  }

  // ───────────────── DISPATCHER ─────────────────

  private async dispatch(
    raw: proto.IWebMessageInfo
  ): Promise<void> {
    const key = raw?.key;

    if (!key || key.fromMe) return;

    const jid = key.remoteJid;

    if (!jid || jid === "status@broadcast") return;

    // This bot is intended for private chats.
    if (jid.endsWith("@g.us")) return;

    const phoneNumber = jid.split("@")[0];
    const session = this.getSession(jid);

    const ctx = this.buildContext(
      jid,
      phoneNumber,
      raw,
      session
    );

    if (ctx.location) {
      await this.onLocation(ctx);
      return;
    }

    if (!ctx.text) return;

    const message = ctx.text.trim();
    const lower = message.toLowerCase();

    // Handle commands before sending messages to the AI service.
    switch (lower) {
      case "hi":
      case "hello":
      case "start":
      case "/start":
        await this.onStart(ctx);
        return;

      case "help":
      case "/help":
        await this.onHelp(ctx);
        return;

      case "node":
      case "nodes":
      case "/node":
      case "nearby nodes":
        await this.onNode(ctx);
        return;

      case "location":
      case "/location":
        await this.onLocationCommand(ctx);
        return;

      default:
        await this.onText(ctx);
    }
  }

  // ───────────────── CONTEXT ─────────────────

  private buildContext(
    jid: string,
    phoneNumber: string,
    raw: proto.IWebMessageInfo,
    session: WhatsAppSessionData
  ): WhatsAppContext {
    let msgContent: any = raw.message;

    // Unwrap common WhatsApp message wrappers.
    while (
      msgContent?.ephemeralMessage?.message ||
      msgContent?.viewOnceMessage?.message ||
      msgContent?.viewOnceMessageV2?.message
    ) {
      msgContent =
        msgContent.ephemeralMessage?.message ??
        msgContent.viewOnceMessage?.message ??
        msgContent.viewOnceMessageV2?.message;
    }

    const text =
      msgContent?.conversation ??
      msgContent?.extendedTextMessage?.text ??
      msgContent?.imageMessage?.caption ??
      msgContent?.videoMessage?.caption ??
      null;

    const locMsg = msgContent?.locationMessage;

    const location = locMsg
      ? {
          latitude: locMsg.degreesLatitude,
          longitude: locMsg.degreesLongitude,
        }
      : null;

    const socket = this.socket!;

    return {
      socket,
      message: raw,
      from: jid,
      phoneNumber,
      text,
      location,
      session,

      reply: async (replyText: string) => {
        await socket.sendMessage(jid, {
          text: replyText,
        });
      },
    };
  }

  // ───────────────── START ─────────────────

  private async onStart(
    ctx: WhatsAppContext
  ): Promise<void> {
    const { text, askLocation } =
      await this.whatsappService.handleStart(
        ctx.phoneNumber,
        ctx.phoneNumber
      );

    await ctx.reply(text);

    if (askLocation && !ctx.session.locationAsked) {
      ctx.session.awaitingLocation = true;
      ctx.session.locationAsked = true;

      await ctx.reply(
        "📍 Please share your current location:\n\n" +
        "Tap 📎 → Location → Send Your Current Location"
      );
    }
  }

  // ───────────────── HELP ─────────────────

  private async onHelp(
    ctx: WhatsAppContext
  ): Promise<void> {
    await ctx.reply(
      this.whatsappService.getHelpMessage()
    );
  }

  // ───────────────── NEARBY NODES ─────────────────

  private async onNode(
    ctx: WhatsAppContext
  ): Promise<void> {
    try {
      await ctx.reply(
        "🔍 Finding nearby sensor nodes..."
      );

      const message =
        await this.whatsappService.getNearbyNodesMessage(
          ctx.phoneNumber
        );

      await ctx.reply(message);
    } catch (error) {
      logger.error("Nearby node lookup failed", {
        error,
        phoneNumber: ctx.phoneNumber,
      });

      await ctx.reply(
        "Unable to find nearby sensor nodes right now. Please try again."
      );
    }
  }

  // ───────────────── LOCATION COMMAND ─────────────────

  private async onLocationCommand(
    ctx: WhatsAppContext
  ): Promise<void> {
    const message =
      await this.whatsappService.getLocationMessage(
        ctx.phoneNumber
      );

    await ctx.reply(message);

    if (!(await this.whatsappService.hasLocation(ctx.phoneNumber))) {
      ctx.session.awaitingLocation = true;
      ctx.session.locationAsked = true;
    }
  }

  // ───────────────── LOCATION MESSAGE ─────────────────

  private async onLocation(
    ctx: WhatsAppContext
  ): Promise<void> {
    if (!ctx.location) return;

    const { latitude, longitude } = ctx.location;

    if (
      latitude == null ||
      longitude == null
    ) {
      await ctx.reply(
        "Invalid location. Please share your current location again."
      );
      return;
    }

    const reply =
      await this.whatsappService.saveLocation(
        ctx.phoneNumber,
        latitude,
        longitude
      );

    ctx.session.awaitingLocation = false;
    ctx.session.locationAsked = false;

    await ctx.reply(reply);
  }

  // ───────────────── NORMAL TEXT / AI ─────────────────

  private async onText(
    ctx: WhatsAppContext
  ): Promise<void> {
    if (!ctx.text || !this.socket) return;

    try {
      await this.socket.sendPresenceUpdate(
        "composing",
        ctx.from
      );

      const result =
        await this.whatsappService.handleUserMessage(
          ctx.phoneNumber,
          ctx.text
        );

      switch (result.type) {
        case "answer":
        case "error": {
          await ctx.reply(
            result.text ?? "Something went wrong."
          );
          break;
        }

        case "payment_required": {
          await ctx.reply(
            result.text ?? "Payment required."
          );

          if (result.qrBuffer) {
            await this.socket.sendMessage(ctx.from, {
              image: result.qrBuffer,
              caption:
                "💳 Scan with Phantom / Solflare\n" +
                `Memo: ${result.paymentId}`,
            });
          }

          if (result.text?.toLowerCase().includes("location")) {
            ctx.session.awaitingLocation = true;

            await ctx.reply(
              "📍 Share your location to continue:\n\n" +
              "Tap 📎 → Location → Send Your Current Location"
            );
          }

          break;
        }
      }
    } catch (error) {
      logger.error("WhatsApp AI message failed", {
        error,
        phoneNumber: ctx.phoneNumber,
      });

      await ctx.reply(
        "Sorry, something went wrong. Please try again."
      );
    } finally {
      // Always stop the typing indicator, including on errors.
      await this.socket
        ?.sendPresenceUpdate("paused", ctx.from)
        .catch(() => undefined);
    }
  }

  // ───────────────── USER NOTIFIER ─────────────────

  async sendMessage(
    chatId: string | number,
    text: string
  ): Promise<void> {
    if (!this.socket) {
      logger.error(
        "WhatsApp socket not initialized — cannot send message"
      );
      return;
    }

    const rawChatId = String(chatId);

    const jid = rawChatId.includes("@")
      ? rawChatId
      : `${rawChatId.replace(/\D/g, "")}@s.whatsapp.net`;

    try {
      await this.socket.sendMessage(jid, { text });
    } catch (error) {
      logger.error("Failed to send WhatsApp message", {
        chatId,
        error,
      });
    }
  }
}
