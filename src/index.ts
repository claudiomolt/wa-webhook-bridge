import { config, validateConfig } from "./config.js";
import { log } from "./logger.js";
import { startWhatsApp } from "./connection.js";
import { startServer } from "./server.js";

log.info("wa-webhook-bridge starting...");
validateConfig();
log.info(`Webhook target: ${config.webhookUrl}`);

startServer();
await startWhatsApp();
