const timestamp = () => new Date().toISOString();

export const log = {
  info: (msg: string, ...args: unknown[]) =>
    console.log(`[${timestamp()}] ℹ️  ${msg}`, ...args),
  warn: (msg: string, ...args: unknown[]) =>
    console.warn(`[${timestamp()}] ⚠️  ${msg}`, ...args),
  error: (msg: string, ...args: unknown[]) =>
    console.error(`[${timestamp()}] ❌ ${msg}`, ...args),
  success: (msg: string, ...args: unknown[]) =>
    console.log(`[${timestamp()}] ✅ ${msg}`, ...args),
  debug: (msg: string, ...args: unknown[]) => {
    if (process.env.DEBUG) console.log(`[${timestamp()}] 🔍 ${msg}`, ...args);
  },
};
