/**
 * Webhook delivery with retry logic (exponential backoff).
 */

import { config } from "./config.js";
import { log } from "./logger.js";
import type { MetaWebhookPayload } from "./transform.js";

export async function deliverWebhook(
  payload: MetaWebhookPayload
): Promise<boolean> {
  const { webhookUrl, webhookSecret, maxRetries, retryBaseMs } = config;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (webhookSecret) {
        headers["X-Hub-Signature-256"] = await computeSignature(
          webhookSecret,
          JSON.stringify(payload)
        );
      }

      const res = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        log.success(`Webhook delivered (${res.status})`);
        return true;
      }

      log.warn(
        `Webhook returned ${res.status} (attempt ${attempt + 1}/${maxRetries + 1})`
      );
    } catch (err) {
      log.error(
        `Webhook delivery failed (attempt ${attempt + 1}/${maxRetries + 1}):`,
        err
      );
    }

    if (attempt < maxRetries) {
      const delay = retryBaseMs * Math.pow(2, attempt);
      log.info(`Retrying in ${delay}ms...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  log.error("Webhook delivery exhausted all retries");
  return false;
}

async function computeSignature(
  secret: string,
  body: string
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body)
  );
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sha256=${hex}`;
}
