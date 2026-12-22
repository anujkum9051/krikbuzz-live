import React, { useState, useContext, useRef, useEffect } from "react";
import {
  Mic,
  Send,
  Sparkles,
  Target,
  MessagesSquare,
  Trophy,
} from "lucide-react";
import { api, match } from "../services/api";
import Session from "../context/Session";
import { next } from "../utils/score";
export function Fans({ game: g, rows, chat }) {
  const { user, login } = useContext(Session);
  const over = next(g),
    innings = g.first.done ? 2 : 1,
    key = [user?.id, g.cycle, innings, over].join("-");
  const [busy, setBusy] = useState(false),
    [error, warn] = useState(""),
    [answer, show] = useState(null),
    [q, ask] = useState(""),
    [msg, write] = useState("");
  const log = useRef();
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen() {
    const rec = new Speech();
    rec.lang = "en-IN";
    rec.onresult = (e) => ask(e.results[0][0].transcript);
    rec.onerror = () => warn("Voice unavailable. Type a question instead.");
    rec.start();
  }
  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [chat]);
  async function run(path, body, cb) {
    if (!user) return login();
    warn("");
    setBusy(true);
    try {
      cb(await api(match + "/" + path, body));
    } catch (e) {
      warn(e.message);
    } finally {
      setBusy(false);
    }
  }
  const pick = localStorage.getItem(key);
  return (
    <aside>
      <section className="predict">
        <h2>
          <Target /> Predict the over
        </h2>
        {over && over <= 20 ? (
          <>
            <p>
              Innings {innings} · How many runs in over {over}?
            </p>
            <div className="flex gap-2 my-3">
              {["0-5", "6-10", "11+"].map((bucket) => (
                <button
                  className={"grow " + (pick === bucket ? "primary" : "light")}
                  key={bucket}
                  disabled={busy || !!pick}
                  onClick={() =>
                    run(
                      "predictions",
                      { cycle: g.cycle, innings, over, bucket },
                      () => localStorage.setItem(key, bucket),
                    )
                  }
                >
                  {bucket}
                </button>
              ))}
            </div>
            <small>
              {pick ? "Prediction saved" : "Locks at the first delivery"} · +10
              pts for a hit
            </small>
          </>
        ) : (
          <p>Waiting for the next innings</p>
        )}
      </section>
      {error && (
        <button className="error" role="alert" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      <section>
        <h2>
          <Sparkles /> Ask the Match
        </h2>
        <div className="flex gap-2 flex-wrap">
          {["Top scorer?", "Runs needed?", "Boundaries?"].map((x) => (
            <button key={x} className="chip" onClick={() => ask(x)}>
              {x}
            </button>
          ))}
        </div>
        {answer && (
          <blockquote>
            {answer.answer}
            <small className="block">
              {answer.source === "groq"
                ? "Groq · verified facts"
                : "Factual fallback"}
            </small>
          </blockquote>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("ask", { question: q }, (r) => {
              show(r);
              ask("");
            });
          }}
        >
          <input
            required
            maxLength="300"
            value={q}
            onChange={(e) => ask(e.target.value)}
            aria-label="Question"
            placeholder="Ask about this match…"
          />
          {Speech && (
            <button
              type="button"
              aria-label="Dictate question"
              onClick={listen}
            >
              <Mic size={17} />
            </button>
          )}
          <button className="primary" aria-label="Ask" disabled={busy}>
            <Send size={17} />
          </button>
        </form>
      </section>
      <section>
        <h2>
          <MessagesSquare /> Fan chat
        </h2>
        <div ref={log} className="overflow-auto max-h-64" role="log">
          {chat.length
            ? chat.map((x) => (
                <article key={x.id}>
                  <b>{x.name}</b>{" "}
                  <small>
                    {new Date(x.timestamp).toLocaleTimeString()} ·{" "}
                    {x.moderation}
                  </small>
                  <p>{x.message}</p>
                </article>
              ))
            : "Be the first to cheer."}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("chat", { message: msg }, () => write(""));
          }}
        >
          <input
            required
            maxLength="280"
            value={msg}
            onChange={(e) => write(e.target.value)}
            aria-label="Message"
            placeholder="Join the conversation…"
          />
          <button aria-label="Send message" disabled={busy} className="primary">
            <Send size={17} />
          </button>
        </form>
      </section>
      <section id="leaders">
        <h2>
          <Trophy /> Leaderboard
        </h2>
        {rows.length
          ? rows.map((r, i) => (
              <article key={r._id}>
                <b className="float-right">{r.points} pts</b>
                {i + 1}. {r.name}
              </article>
            ))
          : "Standings update after each over."}
      </section>
    </aside>
  );
}
