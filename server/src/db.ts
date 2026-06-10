import { Pool } from "pg";
import fs from "fs";
import path from "path";
import { config } from "./config";

export const pool = new Pool({
  connectionString: config.databaseUrl,
  // Hosted Postgres (Neon, Render, Supabase) requires SSL; local usually doesn't.
  ssl: /localhost|127\.0\.0\.1/.test(config.databaseUrl) ? undefined : { rejectUnauthorized: false },
  max: 5,
});

export async function migrate() {
  const sqlPath = fs.existsSync(path.join(__dirname, "schema.sql"))
    ? path.join(__dirname, "schema.sql")
    : path.join(__dirname, "../src/schema.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  await pool.query(sql);
}

/* ── Row types ── */
export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  openrouter_key: string | null;
  openrouter_model: string | null;
  created_at: Date;
}
export interface TrackerRow {
  id: number;
  user_id: number;
  name: string;
  description: string;
  keywords: string;
  created_at: Date;
  last_refreshed_at: Date | null;
}
export interface ArticleRow {
  id: number;
  url: string;
  title: string;
  snippet: string;
  source: string;
  published_at: Date | null;
  fetched_at: Date;
}
export interface AnalysisRow {
  id: number;
  tracker_id: number;
  model: string;
  content: string;
  article_count: number;
  created_at: Date;
}

/* ── Users ── */
export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const r = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
  return r.rows[0] || null;
}
export async function findUserById(id: number): Promise<UserRow | null> {
  const r = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  return r.rows[0] || null;
}
export async function createUser(email: string, passwordHash: string): Promise<UserRow> {
  const r = await pool.query(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING *",
    [email, passwordHash]
  );
  return r.rows[0];
}
export async function updateUserSettings(
  id: number,
  fields: { openrouter_model?: string | null; openrouter_key?: string | null }
): Promise<UserRow> {
  const sets: string[] = [];
  const vals: unknown[] = [];
  let i = 1;
  if ("openrouter_model" in fields) {
    sets.push(`openrouter_model = $${i++}`);
    vals.push(fields.openrouter_model);
  }
  if ("openrouter_key" in fields) {
    sets.push(`openrouter_key = $${i++}`);
    vals.push(fields.openrouter_key);
  }
  if (!sets.length) return (await findUserById(id))!;
  vals.push(id);
  const r = await pool.query(`UPDATE users SET ${sets.join(", ")} WHERE id = $${i} RETURNING *`, vals);
  return r.rows[0];
}

/* ── Trackers ── */
export async function listTrackers(userId: number) {
  const r = await pool.query(
    `SELECT t.*,
            (SELECT COUNT(*)::int FROM tracker_articles ta WHERE ta.tracker_id = t.id) AS article_count,
            (SELECT COUNT(*)::int FROM analyses a WHERE a.tracker_id = t.id) AS analysis_count
       FROM trackers t
      WHERE t.user_id = $1
      ORDER BY t.created_at DESC`,
    [userId]
  );
  return r.rows as (TrackerRow & { article_count: number; analysis_count: number })[];
}
export async function getTracker(id: number, userId: number): Promise<TrackerRow | null> {
  if (!Number.isInteger(id)) return null;
  const r = await pool.query("SELECT * FROM trackers WHERE id = $1 AND user_id = $2", [id, userId]);
  return r.rows[0] || null;
}
export async function getTrackerById(id: number): Promise<TrackerRow | null> {
  const r = await pool.query("SELECT * FROM trackers WHERE id = $1", [id]);
  return r.rows[0] || null;
}
export async function createTracker(
  userId: number,
  data: { name: string; description: string; keywords: string }
): Promise<TrackerRow> {
  const r = await pool.query(
    "INSERT INTO trackers (user_id, name, description, keywords) VALUES ($1, $2, $3, $4) RETURNING *",
    [userId, data.name, data.description, data.keywords]
  );
  return r.rows[0];
}
export async function updateTracker(
  id: number,
  data: { name: string; description: string; keywords: string }
): Promise<TrackerRow> {
  const r = await pool.query(
    "UPDATE trackers SET name = $1, description = $2, keywords = $3 WHERE id = $4 RETURNING *",
    [data.name, data.description, data.keywords, id]
  );
  return r.rows[0];
}
export async function deleteTracker(id: number) {
  await pool.query("DELETE FROM trackers WHERE id = $1", [id]);
}
export async function touchTrackerRefreshed(id: number) {
  await pool.query("UPDATE trackers SET last_refreshed_at = now() WHERE id = $1", [id]);
}
export async function listAllTrackerIds(): Promise<{ id: number; name: string }[]> {
  const r = await pool.query("SELECT id, name FROM trackers");
  return r.rows;
}

/* ── Articles ── */
export async function upsertArticleAndLink(
  trackerId: number,
  a: { url: string; title: string; snippet: string; source: string; publishedAt: Date | null }
): Promise<boolean> {
  const art = await pool.query(
    `INSERT INTO articles (url, title, snippet, source, published_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (url) DO UPDATE SET url = EXCLUDED.url
     RETURNING id`,
    [a.url, a.title, a.snippet, a.source, a.publishedAt]
  );
  const articleId: number = art.rows[0].id;
  const link = await pool.query(
    `INSERT INTO tracker_articles (tracker_id, article_id)
     VALUES ($1, $2)
     ON CONFLICT (tracker_id, article_id) DO NOTHING
     RETURNING article_id`,
    [trackerId, articleId]
  );
  return link.rowCount === 1; // true if newly linked
}
export async function listTrackerArticles(trackerId: number, limit: number): Promise<ArticleRow[]> {
  const r = await pool.query(
    `SELECT a.* FROM articles a
       JOIN tracker_articles ta ON ta.article_id = a.id
      WHERE ta.tracker_id = $1
      ORDER BY a.published_at DESC NULLS LAST
      LIMIT $2`,
    [trackerId, limit]
  );
  return r.rows;
}
export async function trackerArticleStats(trackerId: number) {
  const total = await pool.query(
    "SELECT COUNT(*)::int AS n FROM tracker_articles WHERE tracker_id = $1",
    [trackerId]
  );
  const volume = await pool.query(
    `SELECT to_char(a.published_at, 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
       FROM articles a JOIN tracker_articles ta ON ta.article_id = a.id
      WHERE ta.tracker_id = $1 AND a.published_at IS NOT NULL
      GROUP BY 1 ORDER BY 1 DESC LIMIT 30`,
    [trackerId]
  );
  const sources = await pool.query(
    `SELECT COALESCE(NULLIF(a.source, ''), 'Unknown') AS source, COUNT(*)::int AS count
       FROM articles a JOIN tracker_articles ta ON ta.article_id = a.id
      WHERE ta.tracker_id = $1
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12`,
    [trackerId]
  );
  return {
    total: total.rows[0].n as number,
    volumeByDay: (volume.rows as { date: string; count: number }[]).reverse(),
    sourceDistribution: sources.rows as { source: string; count: number }[],
  };
}

/* ── Analyses ── */
export async function createAnalysis(
  trackerId: number,
  model: string,
  content: string,
  articleCount: number
): Promise<AnalysisRow> {
  const r = await pool.query(
    "INSERT INTO analyses (tracker_id, model, content, article_count) VALUES ($1, $2, $3, $4) RETURNING *",
    [trackerId, model, content, articleCount]
  );
  return r.rows[0];
}
export async function latestAnalysis(trackerId: number): Promise<AnalysisRow | null> {
  const r = await pool.query(
    "SELECT * FROM analyses WHERE tracker_id = $1 ORDER BY created_at DESC LIMIT 1",
    [trackerId]
  );
  return r.rows[0] || null;
}
export async function analysisHistory(trackerId: number) {
  const r = await pool.query(
    `SELECT id, model, created_at, article_count
       FROM analyses WHERE tracker_id = $1
      ORDER BY created_at DESC LIMIT 20`,
    [trackerId]
  );
  return r.rows;
}
