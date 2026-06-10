import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import cron from "node-cron";
import { config } from "./config";
import { listAllTrackerIds, migrate } from "./db";
import authRoutes from "./routes/auth";
import trackerRoutes from "./routes/trackers";
import analysisRoutes from "./routes/analysis";
import settingsRoutes from "./routes/settings";
import { refreshTracker } from "./services/matching";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/trackers", trackerRoutes);
app.use("/api", analysisRoutes);
app.use("/api/settings", settingsRoutes);

// Serve the built client in production.
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

async function main() {
  await migrate();
  console.log("Database schema is up to date.");

  // Optional background refresh of every tracker (REFRESH_CRON env, e.g. "*/30 * * * *").
  if (config.refreshCron) {
    cron.schedule(config.refreshCron, async () => {
      const trackers = await listAllTrackerIds();
      for (const t of trackers) {
        try {
          await refreshTracker(t.id);
          console.log(`Cron refreshed tracker "${t.name}"`);
        } catch (err) {
          console.warn(`Cron refresh failed for "${t.name}":`, (err as Error).message);
        }
      }
    });
    console.log(`Background refresh scheduled: ${config.refreshCron}`);
  }

  app.listen(config.port, () => {
    console.log(`Vantage server listening on :${config.port}`);
  });
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
