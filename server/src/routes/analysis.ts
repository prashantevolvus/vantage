import { Router } from "express";
import { analysisHistory, getTracker, latestAnalysis } from "../db";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { runAnalysis } from "../services/analyze";
import { LlmError } from "../services/llm";

const router = Router();
router.use(requireAuth);

router.post("/trackers/:id/analyze", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  try {
    const analysis = await runAnalysis(tracker.id, req.userId!);
    res.json(analysis);
  } catch (err) {
    if (err instanceof LlmError) return res.status(err.status).json({ error: err.message });
    console.error("Analysis failed:", err);
    res.status(500).json({ error: "Analysis failed. Try again, or pick a different model in Settings." });
  }
});

router.get("/trackers/:id/analysis/latest", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  const latest = await latestAnalysis(tracker.id);
  if (!latest) return res.json(null);
  res.json({
    id: latest.id,
    model: latest.model,
    createdAt: latest.created_at,
    articleCount: latest.article_count,
    content: JSON.parse(latest.content),
  });
});

router.get("/trackers/:id/analysis/history", async (req: AuthedRequest, res) => {
  const tracker = await getTracker(Number(req.params.id), req.userId!);
  if (!tracker) return res.status(404).json({ error: "Tracker not found." });
  res.json(await analysisHistory(tracker.id));
});

export default router;
