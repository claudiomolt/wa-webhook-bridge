/**
 * WhatsApp connection via Baileys.
 */

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  makeCacheableSignalKeyStore,
} from "@whiskeysockets/baileys";
import type { proto } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import { config } from "./config.js";
import { log } from "./logger.js";
import { transformMessage } from "./transform.js";
import { deliverWebhook } from "./webhook.js";

let selfJid = "";
let connectionState: "disconnected" | "connecting" | "open" = "disconnected";

export function getConnectionState() {
  return connectionState;
}

export async function startWhatsApp(): Promise<void> {
  const { state, saveCreds } = await useMultiFileAuthState(config.authDir);

  const sock = makeWASocket({
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, {
        info: () => {},
        error: () => {},
        warn: () => {},
        debug: () => {},
        trace: () => {},
        child: () => ({ info: () => {}, error: () => {}, warn: () => {}, debug: () => {}, trace: () => {}, child: () => null as any }),
      } as any),
    },
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      log.info("Scan this QR code to log in:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      connectionState = "open";
      selfJid = sock.user?.id ?? "";
      log.success(`Connected as ${selfJid}`);
    } else if (connection === "close") {
      connectionState = "disconnected";
      const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        log.error("Logged out. Delete auth/ folder and restart to re-login.");
      } else {
        log.warn(`Disconnected (code ${statusCode}). Reconnecting...`);
        setTimeout(startWhatsApp, 3000);
      }
    } else if (connection === "connecting") {
      connectionState = "connecting";
      log.info("Connecting to WhatsApp...");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      // Skip own messages and status broadcasts
      if (msg.key.fromMe) continue;
      if (msg.key.remoteJid === "status@broadcast") continue;

      log.info(
        `Message from ${msg.key.remoteJid} (${msg.pushName ?? "unknown"})`
      );

      const payload = transformMessage(
        msg as proto.IWebMessageInfo,
        selfJid
      );
      if (!payload) {
        log.debug("Unsupported message type, skipping");
        continue;
      }

      await deliverWebhook(payload);
    }
  });
}
