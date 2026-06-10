import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";

interface Settings {
  model: string;
  defaultModel: string;
  keyMasked: string | null;
  serverKeyConfigured: boolean;
}

const MODEL_PRESETS = [
  "openrouter/auto",
  "anthropic/claude-sonnet-4",
  "anthropic/claude-3.5-haiku",
  "openai/gpt-4o-mini",
  "google/gemini-2.0-flash-001",
  "meta-llama/llama-3.3-70b-instruct",
  "deepseek/deepseek-chat",
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Settings>("/settings")
      .then((s) => {
        setSettings(s);
        setModel(s.model);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const body: Record<string, string> = { model };
      if (apiKey) body.apiKey = apiKey;
      else if (clearKey) body.apiKey = "";
      const s = await api<Settings>("/settings", { method: "PUT", body: JSON.stringify(body) });
      setSettings(s);
      setModel(s.model);
      setApiKey("");
      setClearKey(false);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!settings) {
    return (
      <p>
        <span className="spinner" />
        Loading settings…
      </p>
    );
  }

  return (
    <>
      <p className="eyebrow">Configuration</p>
      <h1 className="page-title">LLM settings</h1>
      <p className="page-sub">
        Analyses run through OpenRouter, so any model on their platform works. Your choice
        here applies to every analysis you generate.
      </p>

      <form className="panel" onSubmit={save} style={{ maxWidth: 640 }}>
        <div className="field">
          <label htmlFor="model">Model</label>
          <input
            id="model"
            list="model-presets"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={settings.defaultModel}
          />
          <datalist id="model-presets">
            {MODEL_PRESETS.map((m) => (
              <option value={m} key={m} />
            ))}
          </datalist>
          <p className="hint">
            Any OpenRouter model ID works (see openrouter.ai/models). Leave blank to use the
            server default: <code>{settings.defaultModel}</code>.
          </p>
        </div>

        <div className="field">
          <label htmlFor="apikey">OpenRouter API key</label>
          <input
            id="apikey"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={settings.keyMasked ? `Saved: ${settings.keyMasked}` : "sk-or-…"}
            autoComplete="off"
          />
          <p className="hint">
            {settings.serverKeyConfigured
              ? "The server has a shared key configured, so this is optional — set one to bill usage to your own account."
              : "No shared key is set on the server, so you need your own key from openrouter.ai/keys."}
          </p>
          {settings.keyMasked && (
            <p className="hint">
              <label style={{ display: "inline", textTransform: "none", letterSpacing: 0 }}>
                <input
                  type="checkbox"
                  checked={clearKey}
                  onChange={(e) => setClearKey(e.target.checked)}
                  style={{ width: "auto", marginRight: 6 }}
                />
                Remove my saved key
              </label>
            </p>
          )}
        </div>

        {error && <p className="error-text">{error}</p>}
        {saved && <p style={{ color: "var(--green)", fontFamily: "var(--mono)", fontSize: 13 }}>Saved.</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </form>
    </>
  );
}
