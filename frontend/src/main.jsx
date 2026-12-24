import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Radio,
  Target,
  MessagesSquare,
  Sparkles,
  UserRound,
  ChevronDown,
  LogOut,
  Pause,
  Play,
  StepForward,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import Auth from "./components/Auth";
import WicketAlerts from "./features/WicketAlerts";
import Dashboard from "./pages/Dashboard";
import { api, match, session, remember, restore } from "./services/api";
import { useLive } from "./hooks/useLive";
import Session from "./context/Session";
import "./style.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
const nav = [
  ["live", "Live", Radio],
  ["predict", "Predict", Target],
  ["chat", "Chat", MessagesSquare],
  ["ask", "AI Ask", Sparkles],
];
function Header({ user, save, login, status }) {
  const [active, setActive] = useState(location.hash.slice(1) || "live");
  const profile = useRef();
  useEffect(() => {
    function change() {
      setActive(location.hash.slice(1) || "live");
    }
    function outside(e) {
      if (
        profile.current &&
        (!profile.current.contains(e.target) || e.key === "Escape")
      )
        profile.current.open = false;
    }
    window.addEventListener("hashchange", change);
    document.addEventListener("click", outside);
    document.addEventListener("keydown", outside);
    return () => {
      window.removeEventListener("hashchange", change);
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", outside);
    };
  }, []);
  return (
    <header>
      <div className="bar">
        <a href="#live" className="brand" aria-label="Krikbuzz Live">
          <img src="/icon.svg" alt="" />
          Krikbuzz <em>Live</em>
        </a>
        <nav aria-label="Match navigation">
          {nav.map(([id, title, Icon]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={active === id ? "location" : undefined}
            >
              <Icon />
              {title}
            </a>
          ))}
        </nav>
        <span
          role="status"
          className={"connection " + (status === "Connected" ? "online" : "")}
          title={status}
        >
          {status === "Connected" ? <i /> : <WifiOff />}
          <span>{status}</span>
        </span>
        {user ? (
          <div className="accountBox">
            <details ref={profile} className="account">
              <summary aria-label={"Profile for " + user.name}>
                <span className="avatar">{user.name[0].toUpperCase()}</span>
                <span className="truncate">{user.name}</span>
                <ChevronDown />
              </summary>
              <div className="menu panel">
                <strong>{user.name}</strong>
                <small>
                  {user.role === "ADMIN"
                    ? "Match administrator"
                    : "Fan account"}
                </small>
                <WicketAlerts />
              </div>
            </details>
            <button
              className="signout"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => save(null)}
            >
              <LogOut />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <button className="primary signin" onClick={login}>
            <UserRound /> Sign in
          </button>
        )}
      </div>
    </header>
  );
}
function Admin({ game, catchingUp, status }) {
  const [pending, set] = useState(false),
    [error, warn] = useState("");
  async function control(action) {
    set(true);
    warn("");
    try {
      // Control and delivery events share the ordered socket. An HTTP response
      // can arrive sooner and must never advance the scoreboard on its own.
      await api(match + "/simulate", { action });
    } catch (e) {
      warn(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <section className="panel admin">
      <strong>Match desk</strong>
      {["pause", "step", "resume"].map((action, i) => {
        const Icon = [Pause, StepForward, Play][i];
        return (
          <button
            className="light"
            key={action}
            disabled={
              pending ||
              catchingUp ||
              status !== "Connected" ||
              (action === "step" && !game?.paused) ||
              (action === "pause" && game?.paused) ||
              (action === "resume" && !game?.paused)
            }
            onClick={() => control(action)}
          >
            <Icon />
            {action}
          </button>
        );
      })}
      {error && <span role="alert">{error}</span>}
    </section>
  );
}
function App() {
  const live = useLive(),
    [user, update] = useState(session()?.user),
    [modal, open] = useState(false);
  const [authError, showError] = useState("");
  useEffect(() => {
    let retry,
      active = true;
    const sync = () => update(session()?.user);
    const recover = () => {
      clearTimeout(retry);
      if (
        !session() &&
        (!localStorage["kb-login"] || localStorage["kb-login"] === "out")
      )
        return;
      restore().catch(() => {
        if (active) retry = setTimeout(recover, 10000);
      });
    };
    const changed = (e) => {
      if (e.key === "kb-login") {
        remember(null);
        if (e.newValue !== "out") recover();
      }
    };
    window.addEventListener("storage", changed);
    window.addEventListener("kb-session", sync);
    window.addEventListener("online", recover);
    recover();
    return () => {
      active = false;
      clearTimeout(retry);
      window.removeEventListener("online", recover);
      window.removeEventListener("storage", changed);
      window.removeEventListener("kb-session", sync);
    };
  }, []);
  async function save(s) {
    if (!s)
      try {
        await api("/auth/logout", {});
      } catch {
        showError("Could not sign out. Reconnect and try again.");
        return;
      }
    showError("");
    remember(s);
    localStorage.setItem("kb-login", s ? String(Date.now()) : "out");
    open(false);
  }
  const login = () => open(true);
  return (
    <Session.Provider value={{ user, login }}>
      <div id="live" />
      <Header user={user} login={login} save={save} status={live.status} />
      <div className="wrap">
        {authError && <p role="alert">{authError}</p>}
        {user?.role === "ADMIN" && <Admin {...live} />}
        {live.status !== "Connected" && live.game && (
          <p className="notice" role="status">
            <WifiOff />
            Showing the last saved score. Reconnecting…
          </p>
        )}
        {live.game ? (
          <Dashboard {...live} />
        ) : (
          <div className="loading" role="status">
            <div className="panel">
              <p>
                {live.status === "Reconnecting"
                  ? "Match unavailable. Retrying…"
                  : "Loading match…"}
              </p>
              <div className="skeleton" />
              <div className="skeleton" />
              {live.status === "Reconnecting" && (
                <button className="light" onClick={() => location.reload()}>
                  <RefreshCw />
                  Try again
                </button>
              )}
            </div>
            <div className="panel">
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          </div>
        )}
      </div>
      {modal && <Auth save={save} close={() => open(false)} />}
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
