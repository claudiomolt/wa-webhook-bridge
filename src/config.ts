export const config = {
  webhookUrl: process.env.WEBHOOK_URL ?? "",
  webhookSecret: process.env.WEBHOOK_SECRET ?? "",
  port: parseInt(process.env.PORT ?? "3100", 10),
  authDir: process.env.AUTH_DIR ?? "./auth",
  maxRetries: 3,
  retryBaseMs: 1000,
} as const;

export function validateConfig(): void {
  if (!config.webhookUrl) {
    throw new Error("WEBHOOK_URL environment variable is required");
  }
}
