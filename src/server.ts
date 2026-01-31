/**
 * Health check HTTP server.
 */

import { config } from "./config.js";
import { log } from "./logger.js";
import { getConnectionState } from "./connection.js";

export function startServer(): void {
  Bun.serve({
    port: config.port,
    fetch(req) {
      const url = new URL(req.url);

      if (url.pathname === "/health") {
        const state = getConnectionState();
        return Response.json(
          { status: state === "open" ? "ok" : "degraded", connection: state },
          { status: state === "open" ? 200 : 503 }
        );
      }

      return new Response("wa-webhook-bridge", { status: 200 });
    },
  });

  log.info(`Health check server on http://localhost:${config.port}/health`);
}
