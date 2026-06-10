import { Router } from "express";
import { z } from "zod";
import {
  createTracker, deleteTracker, getTracker, listTrackers,
  listTrackerArticles, trackerArticleStats, updateTracker,
} from "../db";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { refreshTracker } from "../services/matching";

const router = Router();
router.use(requireAuth);

const trackerSchema = z.object({
  name: z.string().min(2, "Give the tracker a name.").max(120),
  description: z.string().max(500).default(""),
  keywords: z.string().max(500).default(""),
});

router.get("/", async (req: AuthedRequest, res) => {
  const trackers = await listTrackers(req.userId!);
  res.json(
    trackers.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      keywords: t.keywords,
      createdAt: t.created_at,
      lastRefreshedAt: t.last_refreshed_at,
      articleCount: t.article_count,
      analysisCount: t.analysis_count,
    }))
  );
});

router.post("/", async (req: AuthedRequest, res) => {
  const parsed = trackerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
  const tracker = await createTracker(req.userId!, parsed.data);
  res.status(201).json(tracker);
});

router.get("/:id", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  const stats = await trackerArticleStats(tracker.id);
  res.json({
    id: tracker.id,
    name: tracker.name,
    description: tracker.description,
    keywords: tracker.keywords,
    createdAt: tracker.created_at,
    lastRefreshedAt: tracker.last_refreshed_at,
    articleCount: stats.total,
  });
});

router.put("/:id", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  const parsed = trackerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
  res.json(await updateTracker(tracker.id, parsed.data));
});

router.delete("/:id", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  await deleteTracker(tracker.id);
  res.json({ ok: true });
});

router.post("/:id/refresh", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  try {
    const result = await refreshTracker(tracker.id);
    res.json(result);
  } catch (err) {
    console.error("Refresh failed:", err);
    res.status(502).json({ error: "Could not reach the news feeds. Try again in a moment." });
  }
});

router.get("/:id/articles", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const articles = await listTrackerArticles(tracker.id, limit);
  res.json(
    articles.map((a) => ({
      id: a.id,
      url: a.url,
      title: a.title,
      snippet: a.snippet,
      source: a.source,
      publishedAt: a.published_at,
    }))
  );
});

/** Chart data computed from stored articles: volume per day + source distribution. */
router.get("/:id/stats", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  res.json(await trackerArticleStats(tracker.id));
});

export default router;
