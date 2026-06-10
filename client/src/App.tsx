import { useEffect, useState } from "react";
import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { clearSession, getEmail, getToken, loadSession } from "./api";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import TrackerPage from "./pages/TrackerPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadSession();
    setAuthed(Boolean(getToken()));
    setReady(true);
  }, []);

  function handleSignedIn() {
    setAuthed(true);
    navigate("/");
  }

  function handleSignOut() {
    clearSession();
    setAuthed(false);
    navigate("/");
  }

  if (!ready) return null;

  if (!authed) return <AuthPage onSignedIn={handleSignedIn} />;

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          Vantage<span className="tick">▾</span>
        </Link>
        <nav className="topnav">
          <Link to="/">Trackers</Link>
          <Link to="/settings">Settings</Link>
          <span style={{ color: "var(--muted)" }}>{getEmail()}</span>
          <button className="quiet" onClick={handleSignOut}>
            Sign out
          </button>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/trackers/:id" element={<TrackerPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </div>
  );
}
