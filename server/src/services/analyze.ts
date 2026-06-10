import { z } from "zod";
import {
  createAnalysis, findUserById, getTrackerById, listTrackerArticles,
} from "../db";
import { config } from "../config";
import { chatCompletion, extractJson, LlmError } from "./llm";

const AnalysisSchema = z.object({
  summary: z.string(),
  key_developments: z.array(z.string()).default([]),
  timeline: z
    .array(
      z.object({
        date: z.string(),
        title: z.string(),
        detail: z.string().default(""),
      })
    )
    .default([]),
  sentiment_trend: z
    .array(
      z.object({
        date: z.string(),
        score: z.number().min(-1).max(1),
        note: z.string().default(""),
      })
    )
    .default([]),
  conclusion: z.string(),
  outlook: z.object({
    drivers: z.array(z.string()).default([]),
    scenarios: z
      .array(
        z.object({
          name: z.string(),
          likelihood: z.enum(["high", "medium", "low"]),
          description: z.string(),
          signals: z.array(z.string()).default([]),
        })
      )
      .default([]),
  }),
});

export type AnalysisContent = z.infer<typeof AnalysisSchema>;

const SYSTEM_PROMPT = `You are a careful news analyst writing an intelligence briefing.
You are given recent headlines and snippets about one tracked topic, each with a source and date.
Produce ONLY a JSON object (no prose, no markdown fences) with exactly this shape:

{
  "summary": "3-5 paragraph current-state briefing, grounded strictly in the supplied articles, citing outlets inline like (BBC).",
  "key_developments": ["5-8 one-line bullets of the most important recent developments"],
  "timeline": [{"date": "YYYY-MM-DD", "title": "short event title", "detail": "1-2 sentence detail"}],
  "sentiment_trend": [{"date": "YYYY-MM-DD", "score": -1.0 to 1.0, "note": "why"}],
  "conclusion": "2-3 paragraph synthesis of what this all means right now",
  "outlook": {
    "drivers": ["the 3-5 forces that will shape what happens next"],
    "scenarios": [
      {"name": "scenario name", "likelihood": "high|medium|low", "description": "what happens", "signals": ["early indicators to watch"]}
    ]
  }
}

Rules:
- timeline: chronological, 6-14 entries, only events evidenced by the articles.
- sentiment_trend: one entry per distinct date present in the articles (up to 14), score reflecting how positive/negative the coverage tone is for that day.
- outlook: 2-4 scenarios. These are clearly-labelled analytical projections, not facts. Never present a prediction as certain.
- If the articles are too thin to support a section, return it with fewer entries rather than inventing content.
- Output raw JSON only.`;

export async function runAnalysis(trackerId: number, userId: number) {
  const tracker = await getTrackerById(trackerId);
  const user = await findUserById(userId);
  if (!tracker || !user) throw new LlmError("Tracker not found.", 404);

  const articles = await listTrackerArticles(trackerId, config.maxArticlesForAnalysis);

  if (articles.length < 3) {
    throw new LlmError("Not enough articles yet — refresh the feed first, or broaden the keywords.", 400);
  }

  const articleBlock = articles
    .map((a, i) => {
      const date = a.published_at ? a.published_at.toISOString().slice(0, 10) : "unknown date";
      return `${i + 1}. [${date}] (${a.source || "unknown"}) ${a.title}\n   ${a.snippet.slice(0, 280)}`;
    })
    .join("\n");

  const userPrompt = `Topic being tracked: "${tracker.name}"
${tracker.description ? `Topic description: ${tracker.description}\n` : ""}Today's date: ${new Date().toISOString().slice(0, 10)}

Articles (most recent first):
${articleBlock}`;

  const { text, model } = await chatCompletion(SYSTEM_PROMPT, userPrompt, {
    apiKey: user.openrouter_key,
    model: user.openrouter_model,
  });

  const parsed = AnalysisSchema.parse(extractJson(text));

  const saved = await createAnalysis(trackerId, model, JSON.stringify(parsed), articles.length);

  return {
    id: saved.id,
    model,
    createdAt: saved.created_at,
    articleCount: articles.length,
    content: parsed,
  };
}
