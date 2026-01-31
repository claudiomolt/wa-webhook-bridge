import { describe, test, expect } from "bun:test";
import { transformMessage, jidToPhone } from "../src/transform.js";
import type { proto } from "@whiskeysockets/baileys";

const SELF_JID = "5491155551234@s.whatsapp.net";
const REMOTE_JID = "5491166667890@s.whatsapp.net";

function makeMsg(
  overrides: Partial<proto.IWebMessageInfo>
): proto.IWebMessageInfo {
  return {
    key: {
      remoteJid: REMOTE_JID,
      fromMe: false,
      id: "ABCDEF123456",
    },
    messageTimestamp: 1700000000,
    pushName: "Test User",
    ...overrides,
  } as proto.IWebMessageInfo;
}

describe("jidToPhone", () => {
  test("strips @s.whatsapp.net", () => {
    expect(jidToPhone("5491155551234@s.whatsapp.net")).toBe("5491155551234");
  });
});

describe("transformMessage", () => {
  test("text conversation", () => {
    const msg = makeMsg({ message: { conversation: "Hello world" } });
    const result = transformMessage(msg, SELF_JID);
    expect(result).not.toBeNull();
    expect(result!.object).toBe("whatsapp_business_account");
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("text");
    expect((m as any).text.body).toBe("Hello world");
    expect(m.from).toBe("5491166667890");
    expect(m.timestamp).toBe("1700000000");
  });

  test("extended text message", () => {
    const msg = makeMsg({
      message: { extendedTextMessage: { text: "Extended!" } },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("text");
    expect((m as any).text.body).toBe("Extended!");
  });

  test("image message", () => {
    const msg = makeMsg({
      message: {
        imageMessage: {
          mimetype: "image/jpeg",
          caption: "A photo",
          fileSha256: new Uint8Array([1, 2, 3]),
        },
      },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("image");
    expect((m as any).image.mime_type).toBe("image/jpeg");
    expect((m as any).image.caption).toBe("A photo");
  });

  test("audio message (voice note)", () => {
    const msg = makeMsg({
      message: {
        audioMessage: {
          mimetype: "audio/ogg; codecs=opus",
          ptt: true,
          fileSha256: new Uint8Array([4, 5, 6]),
        },
      },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("audio");
    expect((m as any).audio.voice).toBe(true);
  });

  test("document message", () => {
    const msg = makeMsg({
      message: {
        documentMessage: {
          mimetype: "application/pdf",
          fileName: "report.pdf",
          fileSha256: new Uint8Array([7, 8]),
        },
      },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("document");
    expect((m as any).document.filename).toBe("report.pdf");
  });

  test("location message", () => {
    const msg = makeMsg({
      message: {
        locationMessage: {
          degreesLatitude: -34.6037,
          degreesLongitude: -58.3816,
          name: "Buenos Aires",
        },
      },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("location");
    expect((m as any).location.latitude).toBe(-34.6037);
    expect((m as any).location.name).toBe("Buenos Aires");
  });

  test("contact message", () => {
    const msg = makeMsg({
      message: {
        contactMessage: {
          displayName: "John Doe",
          vcard: "BEGIN:VCARD\nEND:VCARD",
        },
      },
    });
    const result = transformMessage(msg, SELF_JID);
    const m = result!.entry[0].changes[0].value.messages[0];
    expect(m.type).toBe("contacts");
    expect((m as any).contacts[0].name.formatted_name).toBe("John Doe");
  });

  test("null message returns null", () => {
    const msg = makeMsg({ message: undefined });
    expect(transformMessage(msg, SELF_JID)).toBeNull();
  });

  test("envelope structure matches Meta format", () => {
    const msg = makeMsg({ message: { conversation: "test" } });
    const result = transformMessage(msg, SELF_JID)!;
    expect(result.entry).toHaveLength(1);
    expect(result.entry[0].changes).toHaveLength(1);
    expect(result.entry[0].changes[0].field).toBe("messages");
    expect(result.entry[0].changes[0].value.messaging_product).toBe("whatsapp");
    const contact = result.entry[0].changes[0].value.contacts[0];
    expect(contact.wa_id).toBe("5491166667890");
    expect(contact.profile.name).toBe("Test User");
  });
});
