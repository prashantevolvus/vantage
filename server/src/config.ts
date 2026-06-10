import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "4000", 10),
  jwtSecret: process.env.JWT_SECRET || "dev-only-secret-change-me",
  databaseUrl: process.env.DATABASE_URL || "",
  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || "",
    defaultModel: process.env.DEFAULT_MODEL || "openrouter/auto",
    baseUrl: process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
    appUrl: process.env.APP_URL || "http://localhost:4000",
  },
  // Optional background refresh of all trackers, e.g. "*/30 * * * *". Empty = disabled
  // (recommended off on free hosting tiers where the service sleeps when idle).
  refreshCron: process.env.REFRESH_CRON || "",
  feedCacheTtlMs: parseInt(process.env.FEED_CACHE_TTL_MS || "600000", 10), // 10 min
  maxArticlesForAnalysis: parseInt(process.env.MAX_ARTICLES_FOR_ANALYSIS || "60", 10),
};
