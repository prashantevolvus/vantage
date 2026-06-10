import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "../api";

interface Tracker {
  id: number;
  name: string;
  description: string;
  keywords: string;
  lastRefreshedAt: string | null;
  articleCount: number;
}
interface Article {
  id: number;
  url: string;
  title: string;
  source: string;
  publishedAt: string | null;
}
interface Stats {
  total: number;
  volumeByDay: { date: string; count: number }[];
  sourceDistribution: { source: string; count: number }[];
}
interface Analysis {
  id: number;
  model: string;
  createdAt: string;
  articleCount: number;
  content: {
    summary: string;
    key_developments: string[];
    timeline: { date: string; title: string; detail: string }[];
    sentiment_trend: { date: string; score: number; note: string }[];
    conclusion: string;
    outlook: {
      drivers: string[];
      scenarios: { name: string; likelihood: string; description: string; signals: string[] }[];
    };
  };
}

const INK = "#141c26";
const COBALT = "#1b49c8";
const AMBER = "#c8860a";
const MUTED = "#5b6675";

export default function TrackerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    const [t, a, s, latest] = await Promise.all([
      api<Tracker>(`/trackers/${id}`),
      api<Article[]>(`/trackers/${id}/articles?limit=40`),
      api<Stats>(`/trackers/${id}/stats`),
      api<Analysis | null>(`/trackers/${id}/analysis/latest`),
    ]);
    setTracker(t);
    setArticles(a);
    setStats(s);
    setAnalysis(latest);
  }, [id]);

  useEffect(() => {
    loadAll().catch((e) => setError(e.message));
  }, [loadAll]);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  }

  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      const r = await api<{ matched: number; newlyLinked: number }>(`/trackers/${id}/refresh`, { method: "POST" });
      await loadAll();
      flash(`Feed sync complete — ${r.newlyLinked} new article${r.newlyLinked === 1 ? "" : "s"}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }

  async function analyze() {
    setAnalyzing(true);
    setError("");
    try {
      const a = await api<Analysis>(`/trackers/${id}/analyze`, { method: "POST" });
      setAnalysis(a);
      flash(`Analysis generated with ${a.model}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this tracker and its history?")) return;
    await api(`/trackers/${id}`, { method: "DELETE" });
    navigate("/");
  }

  if (!tracker) {
    return (
      <p>
        <span className="spinner" />
        Loading tracker…
      </p>
    );
  }

  const c = analysis?.content;
  const sentiment = (c?.sentiment_trend || [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const latestSent = sentiment.length ? sentiment[sentiment.length - 1].score : null;

  return (
    <>
      <p className="eyebrow">Tracker</p>
      <h1 className="page-title">{tracker.name}</h1>
      {tracker.description && <p className="page-sub">{tracker.description}</p>}

      <div className="wire" role="status">
        <span>
          <span className="lbl">ARTICLES</span> <b>{stats?.total ?? tracker.articleCount}</b>
        </span>
        <span>
          <span className="lbl">SOURCES</span> <b>{stats?.sourceDistribution.length ?? 0}</b>
        </span>
        <span>
          <span className="lbl">LAST SYNC</span>{" "}
          <b>
            {tracker.lastRefreshedAt
              ? new Date(tracker.lastRefreshedAt).toLocaleString()
              : "NEVER"}
          </b>
        </span>
        {latestSent !== null && (
          <span>
            <span className="lbl">TONE</span>{" "}
            <b className={latestSent >= 0 ? "up" : "down"}>
              {latestSent >= 0 ? "▲" : "▼"} {latestSent.toFixed(2)}
            </b>
          </span>
        )}
        {analysis && (
          <span>
            <span className="lbl">MODEL</span> <b>{analysis.model}</b>
          </span>
        )}
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 28 }}>
        <button onClick={refresh} disabled={refreshing}>
          {refreshing ? <><span className="spinner" />Syncing feeds…</> : "↻ Refresh feed"}
        </button>
        <button className="primary" onClick={analyze} disabled={analyzing}>
          {analyzing ? <><span className="spinner" />Analyzing…</> : "✦ Generate analysis"}
        </button>
        <button className="quiet" onClick={remove}>Delete</button>
      </div>
      {error && <p className="error-text" style={{ marginBottom: 20 }}>{error}</p>}

      <div className="tracker-layout">
        <div>
          {!c ? (
            <div className="empty panel">
              <h3>No analysis yet</h3>
              <p>Refresh the feed to pull in articles, then generate the analysis.</p>
            </div>
          ) : (
            <>
              <section className="section">
                <p className="eyebrow">01 · Current briefing</p>
                <div className="panel briefing">
                  {c.summary.split(/\n\n+/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                  {c.key_developments.length > 0 && (
                    <>
                      <p style={{ fontFamily: "var(--mono)", fontSize: 11.5, letterSpacing: "0.1em", color: "var(--muted)", marginTop: 18 }}>
                        KEY DEVELOPMENTS
                      </p>
                      <ul className="kd-list">
                        {c.key_developments.map((k, i) => (
                          <li key={i}>{k}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </section>

              <section className="section">
                <p className="eyebrow">02 · Timeline</p>
                <ul className="timeline">
                  {c.timeline.map((ev, i) => (
                    <li key={i}>
                      <div className="t-date">{ev.date}</div>
                      <div className="t-title">{ev.title}</div>
                      {ev.detail && <p className="t-detail">{ev.detail}</p>}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="section">
                <p className="eyebrow">03 · Signals & charts</p>
                <div className="chart-grid">
                  <div className="chart-box chart-wide">
                    <h4>Coverage volume — articles per day</h4>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={stats?.volumeByDay || []}>
                        <CartesianGrid stroke="#e8ebef" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} width={28} />
                        <Tooltip />
                        <Bar dataKey="count" fill={COBALT} radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="chart-box">
                    <h4>Coverage tone (−1 … +1)</h4>
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={sentiment}>
                        <CartesianGrid stroke="#e8ebef" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                        <YAxis domain={[-1, 1]} tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} width={32} />
                        <Tooltip />
                        <Line type="monotone" dataKey="score" stroke={AMBER} strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="chart-box">
                    <h4>Top sources</h4>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={(stats?.sourceDistribution || []).slice(0, 8)} layout="vertical">
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                        <YAxis type="category" dataKey="source" width={110} tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                        <Tooltip />
                        <Bar dataKey="count" fill={INK} radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              <section className="section">
                <p className="eyebrow">04 · Conclusion</p>
                <div className="panel briefing">
                  {c.conclusion.split(/\n\n+/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </section>

              <section className="section">
                <p className="eyebrow">05 · Outlook — where this could go</p>
                <p className="outlook-note">
                  ▲ AI-generated scenario analysis based on recent coverage — projections, not facts.
                </p>
                {c.outlook.drivers.length > 0 && (
                  <div className="panel" style={{ marginBottom: 14 }}>
                    <p style={{ fontFamily: "var(--mono)", fontSize: 11.5, letterSpacing: "0.1em", color: "var(--muted)", margin: "0 0 8px" }}>
                      KEY DRIVERS
                    </p>
                    <ul className="kd-list" style={{ marginBottom: 0 }}>
                      {c.outlook.drivers.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="scenarios">
                  {c.outlook.scenarios.map((s, i) => (
                    <div className="scenario" key={i}>
                      <span className={`likelihood ${s.likelihood}`}>{s.likelihood} likelihood</span>
                      <h4>{s.name}</h4>
                      <p>{s.description}</p>
                      {s.signals.length > 0 && (
                        <>
                          <p style={{ fontFamily: "var(--mono)", fontSize: 10.5, letterSpacing: "0.1em", color: MUTED, margin: "10px 0 4px" }}>
                            WATCH FOR
                          </p>
                          <ul className="signals">
                            {s.signals.map((sig, j) => (
                              <li key={j}>{sig}</li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <p className="hint" style={{ marginTop: 12 }}>
                  Generated {new Date(analysis!.createdAt).toLocaleString()} from {analysis!.articleCount} articles by {analysis!.model}.
                </p>
              </section>
            </>
          )}
        </div>

        <aside>
          <p className="eyebrow">Latest articles</p>
          <div className="panel article-rail">
            {articles.length === 0 ? (
              <p style={{ color: "var(--muted)", margin: 0 }}>
                Nothing yet. Hit “Refresh feed”.
              </p>
            ) : (
              articles.map((a) => (
                <div className="article-item" key={a.id}>
                  <a href={a.url} target="_blank" rel="noreferrer noopener">
                    {a.title}
                  </a>
                  <div className="a-meta">
                    {a.source || "unknown"}
                    {a.publishedAt ? ` · ${new Date(a.publishedAt).toLocaleDateString()}` : ""}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
