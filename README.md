# wa-webhook-bridge

WhatsApp Web → Webhook bridge. Connects to WhatsApp via Baileys and forwards incoming messages to a webhook URL using **Meta's WhatsApp Business API webhook format**.

This lets you build a bot on a platform like Vercel that expects Meta's official webhook format, but power it with a personal WhatsApp number instead of a Business API account.

## How it works

```
WhatsApp Web ←→ Baileys ←→ Transform to Meta format ←→ POST to your webhook
```

1. On first run, a QR code appears in the terminal — scan it with WhatsApp
2. Auth state is persisted in `auth/` so you don't need to scan again
3. Incoming messages are transformed to match [Meta's webhook payload format](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
4. Messages are POSTed to your `WEBHOOK_URL` with retry logic (3 retries, exponential backoff)

## Supported message types

- Text (conversation & extended)
- Image (with caption)
- Video (with caption)
- Audio / Voice notes
- Documents
- Location
- Contacts

## Setup

```bash
# Install dependencies
bun install

# Configure
cp .env.example .env
# Edit .env with your webhook URL

# Run
bun start

# Dev mode (auto-reload)
bun dev
```

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `WEBHOOK_URL` | ✅ | — | URL to POST webhook payloads to |
| `WEBHOOK_SECRET` | No | — | HMAC secret for `X-Hub-Signature-256` header |
| `PORT` | No | `3100` | Health check server port |
| `AUTH_DIR` | No | `./auth` | Directory for auth state persistence |
| `DEBUG` | No | — | Set to any value for debug logs |

## Health check

```
GET http://localhost:3100/health
→ { "status": "ok", "connection": "open" }
```

Returns 503 when not connected to WhatsApp.

## Tests

```bash
bun test
```

## Webhook signature

If `WEBHOOK_SECRET` is set, each request includes an `X-Hub-Signature-256` header with an HMAC-SHA256 signature of the body, matching Meta's verification format: `sha256=<hex>`.

## License

MIT
