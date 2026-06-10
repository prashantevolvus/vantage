import { FormEvent, useState } from "react";
import { api, saveSession } from "../api";

export default function AuthPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ token: string; email: string }>(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      saveSession(res.token, res.email);
      onSignedIn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-hero">
        <h1>
          Vantage<span style={{ color: "var(--amber)" }}>▾</span>
        </h1>
        <p>
          Register a news event or topic. Vantage watches trusted feeds and builds the
          briefing, timeline, charts and outlook for you.
        </p>
      </div>
      <form className="panel" onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="primary" disabled={busy} style={{ width: "100%", marginTop: 8 }}>
          {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
        <p className="auth-toggle">
          {mode === "login" ? (
            <>
              New here?{" "}
              <a href="#" onClick={(e) => { e.preventDefault(); setMode("register"); setError(""); }}>
                Create an account
              </a>
            </>
          ) : (
            <>
              Already registered?{" "}
              <a href="#" onClick={(e) => { e.preventDefault(); setMode("login"); setError(""); }}>
                Sign in
              </a>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
