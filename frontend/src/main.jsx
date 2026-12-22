import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Zap, Wifi } from "lucide-react";
import Auth from "./components/Auth";
import WicketAlerts from "./features/WicketAlerts";
import Dashboard from "./pages/Dashboard";
import { api, match } from "./services/api";
import { useLive } from "./hooks/useLive";
import Session from "./context/Session";
import "./style.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
function App() {
  const live = useLive(),
    [user, update] = useState(
      JSON.parse(sessionStorage.session || "null")?.user,
    ),
    [modal, open] = useState(false);
  function save(s) {
    sessionStorage.session = JSON.stringify(s);
    update(s?.user);
    open(false);
  }
  return (
    <Session.Provider value={{ user, login: () => open(true) }}>
      <header>
        <div>
          <h1>
            <Zap fill="currentColor" /> Krikbuzz <em>Live</em>
          </h1>
          <a href="#leaders">Leaderboard</a>
          <small>
            <Wifi size={14} />
            {live.status}
          </small>
          <button
            className="primary"
            onClick={() => (user ? save(null) : open(true))}
          >
            {user ? "Sign out" : "Sign in"}
          </button>
        </div>
      </header>
      <div className="wrap">
        <div className="intro">
          <div>
            <small>INDIA AI OPEN &nbsp; / &nbsp; ROUND 02</small>
            <h3>Match centre</h3>
          </div>
          <p>Watch every ball. Call the next over.</p>
        </div>
        {user && <WicketAlerts />}
        {user?.role === "ADMIN" && (
          <section>
            Match desk{" "}
            {["pause", "step", "resume"].map((action) => (
              <button
                key={action}
                onClick={() =>
                  api(match + "/simulate", { action })
                    .then(live.setGame)
                    .catch((e) => alert(e.message))
                }
              >
                {action}
              </button>
            ))}
          </section>
        )}
        {live.game ? (
          <Dashboard {...live} />
        ) : (
          <section className="h-72 animate-pulse">
            {live.status === "Reconnecting"
              ? "Match unavailable. Retrying…"
              : "Loading live scores…"}
          </section>
        )}
      </div>
      {modal && <Auth save={save} close={() => open(false)} />}
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
