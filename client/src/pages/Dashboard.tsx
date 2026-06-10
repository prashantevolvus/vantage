import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface Tracker {
  id: number;
  name: string;
  description: string;
  keywords: string;
  createdAt: string;
  lastRefreshedAt: string | null;
  articleCount: number;
  analysisCount: number;
}

export default function Dashboard() {
  const [trackers, setTrackers] = useState<Tracker[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setTrackers(await api<Tracker[]>("/trackers"));
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function createTracker(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/trackers", {
        method: "POST",
        body: JSON.stringify({ name, keywords, description }),
      });
      setName("");
      setKeywords("");
      setDescription("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">Your desk</p>
      <h1 className="page-title">Tracked stories</h1>
      <p className="page-sub">
        Each tracker follows one event or topic across trusted news feeds. Open one to see
        its briefing, timeline, charts, conclusion and outlook.
      </p>

      <div style={{ marginBottom: 24 }}>
        <button className="primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Close" : "+ New tracker"}
        </button>
      </div>

      {showForm && (
        <form className="panel" onSubmit={createTracker} style={{ marginBottom: 28 }}>
          <div className="field">
            <label htmlFor="t-name">Event or topic</label>
            <input
              id="t-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. FIFA World Cup 2026, Indian economy, AI model releases"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="t-keywords">Match keywords (comma-separated)</label>
            <input
              id="t-keywords"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. world cup, fifa, qualifiers"
            />
            <p className="hint">
              Used to search feeds and match headlines. Leave blank to use the topic name.
            </p>
          </div>
          <div className="field">
            <label htmlFor="t-desc">Description (helps the analysis)</label>
            <textarea
              id="t-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What exactly do you want followed?"
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Creating…" : "Create tracker"}
          </button>
        </form>
      )}

      {trackers === null ? (
        <p>
          <span className="spinner" />
          Loading trackers…
        </p>
      ) : trackers.length === 0 ? (
        <div className="empty panel">
          <h3>No trackers yet</h3>
          <p>Create your first tracker to start following a story.</p>
        </div>
      ) : (
        <div className="grid-cards">
          {trackers.map((t) => (
            <div className="card" key={t.id}>
              <h3>
                <Link to={`/trackers/${t.id}`}>{t.name}</Link>
              </h3>
              {t.description && <p>{t.description}</p>}
              <div className="chips">
                {(t.keywords || t.name)
                  .split(",")
                  .map((k) => k.trim())
                  .filter(Boolean)
                  .slice(0, 5)
                  .map((k) => (
                    <span className="chip" key={k}>
                      {k}
                    </span>
                  ))}
              </div>
              <div className="meta">
                {t.articleCount} articles · {t.analysisCount} analyses ·{" "}
                {t.lastRefreshedAt
                  ? `synced ${new Date(t.lastRefreshedAt).toLocaleString()}`
                  : "never synced"}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
