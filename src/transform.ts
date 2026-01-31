/**
 * Transforms Baileys message objects into Meta WhatsApp Business API webhook format.
 * Reference: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components
 */

import type { proto } from "@whiskeysockets/baileys";

// ── Meta webhook types ──────────────────────────────────────────────

export interface MetaWebhookPayload {
  object: "whatsapp_business_account";
  entry: MetaEntry[];
}

export interface MetaEntry {
  id: string;
  changes: MetaChange[];
}

export interface MetaChange {
  value: MetaChangeValue;
  field: "messages";
}

export interface MetaChangeValue {
  messaging_product: "whatsapp";
  metadata: { display_phone_number: string; phone_number_id: string };
  contacts: MetaContact[];
  messages: MetaMessage[];
}

export interface MetaContact {
  profile: { name: string };
  wa_id: string;
}

export interface MetaMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  [key: string]: unknown;
}

// ── Helpers ─────────────────────────────────────────────────────────

/** Extract plain JID (digits only, no @s.whatsapp.net) */
export function jidToPhone(jid: string): string {
  return jid.replace(/@.*$/, "");
}

/** Build the outer Meta envelope around a single message */
export function buildEnvelope(
  selfPhone: string,
  contact: MetaContact,
  message: MetaMessage
): MetaWebhookPayload {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: selfPhone,
        changes: [
          {
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: selfPhone,
                phone_number_id: selfPhone,
              },
              contacts: [contact],
              messages: [message],
            },
            field: "messages",
          },
        ],
      },
    ],
  };
}

// ── Main transformer ────────────────────────────────────────────────

export function transformMessage(
  msg: proto.IWebMessageInfo,
  selfJid: string
): MetaWebhookPayload | null {
  const content = msg.message;
  if (!content) return null;

  const remoteJid = msg.key?.remoteJid ?? "";
  const from = jidToPhone(remoteJid);
  const selfPhone = jidToPhone(selfJid);
  const msgId = msg.key?.id ?? "";
  const ts = String(msg.messageTimestamp ?? Math.floor(Date.now() / 1000));
  const pushName = msg.pushName ?? "";

  const contact: MetaContact = {
    profile: { name: pushName },
    wa_id: from,
  };

  let metaMsg: MetaMessage | null = null;

  // Text (conversation or extendedTextMessage)
  if (content.conversation || content.extendedTextMessage) {
    const body =
      content.conversation ?? content.extendedTextMessage?.text ?? "";
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "text",
      text: { body },
    };
  }

  // Image
  else if (content.imageMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "image",
      image: {
        mime_type: content.imageMessage.mimetype ?? "image/jpeg",
        sha256: content.imageMessage.fileSha256
          ? Buffer.from(content.imageMessage.fileSha256).toString("base64")
          : "",
        id: msgId,
        caption: content.imageMessage.caption ?? undefined,
      },
    };
  }

  // Video
  else if (content.videoMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "video",
      video: {
        mime_type: content.videoMessage.mimetype ?? "video/mp4",
        sha256: content.videoMessage.fileSha256
          ? Buffer.from(content.videoMessage.fileSha256).toString("base64")
          : "",
        id: msgId,
        caption: content.videoMessage.caption ?? undefined,
      },
    };
  }

  // Audio
  else if (content.audioMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "audio",
      audio: {
        mime_type: content.audioMessage.mimetype ?? "audio/ogg; codecs=opus",
        sha256: content.audioMessage.fileSha256
          ? Buffer.from(content.audioMessage.fileSha256).toString("base64")
          : "",
        id: msgId,
        voice: content.audioMessage.ptt ?? false,
      },
    };
  }

  // Document
  else if (content.documentMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "document",
      document: {
        mime_type:
          content.documentMessage.mimetype ?? "application/octet-stream",
        sha256: content.documentMessage.fileSha256
          ? Buffer.from(content.documentMessage.fileSha256).toString("base64")
          : "",
        id: msgId,
        filename: content.documentMessage.fileName ?? "document",
        caption: content.documentMessage.caption ?? undefined,
      },
    };
  }

  // Location
  else if (content.locationMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "location",
      location: {
        latitude: content.locationMessage.degreesLatitude ?? 0,
        longitude: content.locationMessage.degreesLongitude ?? 0,
        name: content.locationMessage.name ?? undefined,
        address: content.locationMessage.address ?? undefined,
      },
    };
  }

  // Contacts
  else if (content.contactMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "contacts",
      contacts: [
        {
          name: {
            formatted_name: content.contactMessage.displayName ?? "",
          },
          vcard: content.contactMessage.vcard ?? "",
        },
      ],
    };
  } else if (content.contactsArrayMessage) {
    metaMsg = {
      from,
      id: msgId,
      timestamp: ts,
      type: "contacts",
      contacts: (content.contactsArrayMessage.contacts ?? []).map((c) => ({
        name: { formatted_name: c.displayName ?? "" },
        vcard: c.vcard ?? "",
      })),
    };
  }

  if (!metaMsg) return null;

  return buildEnvelope(selfPhone, contact, metaMsg);
}
