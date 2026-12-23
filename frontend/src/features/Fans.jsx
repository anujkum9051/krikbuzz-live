import React, { useState, useRef, useContext, useEffect } from "react";
import {
  Mic,
  ArrowUp,
  Send,
  Sparkles,
  Target,
  MessagesSquare,
  Trophy,
  LockKeyhole,
  Check,
  ShieldCheck,
  Clock3,
  ChevronRight,
  ArrowDown,
} from "lucide-react";
import Session from "../context/Session";
import { api, match } from "../services/api";
import { next } from "../utils/score";

function useAction(path) {
  const { user, login } = useContext(Session);
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function send(data, success) {
    if (!user) return login();
    if (busy) return;
    warn("");
    wait(true);
    try {
      success(await api(match + "/" + path, data));
    } catch (e) {
      warn(
        path === "predictions" && e.message.startsWith("Already")
          ? "The over has started or you already have a pick."
          : e.message,
      );
    } finally {
      wait(false);
    }
  }
  return {
    busy,
    send,
    warn,
    error: error ? <p role="alert">{error}</p> : null,
  };
}
function Predict({ g, connected, catchingUp }) {
  const { user } = useContext(Session);
  const over = next(g),
    innings = g.first.done ? 2 : 1;
  const target = [g.cycle, innings, over].join("-"),
    key = [user?.id, target].join("-");
  const [choice, choose] = useState(null);
  const { busy, send, error } = useAction("predictions");
  const saved = localStorage.getItem(key),
    pick =
      saved ||
      (choice?.target === target && (!choice.owner || choice.owner === user?.id)
        ? choice.bucket
        : null);
  return (
    <section className="panel side predict" id="predict" tabIndex="-1">
      <div className="spread">
        <h2>
          <Target />
          Predict the over
        </h2>
        <span className="points">
          <Trophy />
          +10 pts
        </span>
      </div>
      {over > 0 && over <= 20 ? (
        <>
          <p className="question">
            How many runs in <strong>over {over}</strong>?
          </p>
          <div
            className="picks"
            role="group"
            aria-label={"Runs for over " + over}
          >
            {["0-5", "6-10", "11+"].map((bucket) => (
              <button
                key={bucket}
                aria-pressed={pick === bucket}
                disabled={busy || !!saved || !connected || catchingUp}
                onClick={() => choose({ target, owner: user?.id, bucket })}
              >
                {bucket.replace("-", "–")}
                <small>runs</small>
              </button>
            ))}
          </div>
          <button
            className="primary full"
            disabled={
              !!saved || busy || !connected || catchingUp || (!pick && !!user)
            }
            onClick={() => {
              if (!user || pick)
                send({ cycle: g.cycle, innings, over, bucket: pick }, () =>
                  localStorage.setItem(key, pick),
                );
            }}
          >
            {saved ? (
              <>
                <Check />
                Prediction locked
              </>
            ) : busy ? (
              "Saving…"
            ) : !connected ? (
              "Waiting for connection"
            ) : catchingUp ? (
              "Catching up…"
            ) : !user ? (
              "Log in to predict"
            ) : (
              <>
                <LockKeyhole />
                Lock prediction
              </>
            )}
          </button>
          <small className="deadline">
            <Clock3 />
            Innings {innings} ·{" "}
            {saved
              ? "Results at the end of the over"
              : "Closes on the first delivery"}
          </small>
        </>
      ) : (
        <p className="empty">
          Predictions reopen {g.innings === 1 ? "for the chase" : "next match"}.
        </p>
      )}
      {error}
    </section>
  );
}
function Ask({ g }) {
  const [q, ask] = useState(""),
    [answer, show] = useState(null),
    [listening, listen] = useState(false);
  const input = useRef(),
    rec = useRef();
  const { busy, send, warn, error } = useAction("ask");
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(() => () => rec.current?.abort(), []);
  function dictate() {
    if (listening) return rec.current.stop();
    try {
      const voice = new Speech();
      rec.current = voice;
      voice.lang = "en-IN";
      voice.onresult = (e) => ask(e.results[0][0].transcript.slice(0, 300));
      voice.onerror = () => {
        warn("Voice unavailable. Type your question instead.");
        listen(false);
      };
      voice.onend = () => listen(false);
      warn("");
      listen(true);
      voice.start();
    } catch {
      listen(false);
      warn("Voice unavailable. Type your question instead.");
    }
  }
  return (
    <section className="panel side ask" id="ask" tabIndex="-1">
      <h2>
        <Sparkles />
        Ask the Match
      </h2>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim())
            send({ question: q }, (r) => {
              show({ ...r, prompt: q, cycle: g.cycle });
              ask("");
            });
        }}
      >
        <input
          required
          ref={input}
          maxLength="300"
          value={q}
          disabled={busy}
          onChange={(e) => ask(e.target.value)}
          aria-label="Question"
          placeholder={listening ? "Listening…" : "Ask about this match…"}
        />
        {Speech && (
          <button
            type="button"
            className={"icon " + (listening ? "accent" : "")}
            aria-label="Dictate question"
            aria-pressed={listening}
            disabled={busy}
            onClick={dictate}
          >
            <Mic />
          </button>
        )}
        <button className="send" disabled={busy || !q.trim()} aria-label="Ask">
          <ArrowUp />
        </button>
      </form>
      <div className="suggest">
        {["Top scorer?", "Runs needed?", "Boundaries?"].map((x) => (
          <button
            key={x}
            disabled={busy}
            onClick={() => {
              ask(x);
              input.current.focus();
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {busy && (
        <p className="response" role="status">
          Checking the scorecard…
        </p>
      )}
      {answer?.cycle === g.cycle && !busy && (
        <div className="response" role="status">
          <b>{answer.prompt}</b>
          <p>{answer.answer}</p>
          <small>
            {answer.source === "groq"
              ? "Groq · verified facts"
              : "Factual fallback"}
          </small>
        </div>
      )}
      {error}
    </section>
  );
}
function Chat({ chat, connected }) {
  const [msg, write] = useState(""),
    [bottom, stick] = useState(true);
  const log = useRef();
  const { send, busy, error } = useAction("chat");
  function latest() {
    log.current.scrollTop = log.current.scrollHeight;
    stick(true);
  }
  useEffect(() => {
    if (bottom) latest();
  }, [chat, bottom]);
  return (
    <section className="panel side chat" id="chat" tabIndex="-1">
      <div className="spread">
        <h2>
          <MessagesSquare />
          Fan chat
        </h2>
        <small className="moderated">
          <ShieldCheck />
          Moderated
        </small>
      </div>
      <div
        className="log"
        ref={log}
        role="log"
        tabIndex="0"
        aria-label="Recent messages"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick(el.scrollHeight - el.scrollTop - el.clientHeight < 18);
        }}
      >
        {chat.length ? (
          chat.map((x) => (
            <div className="chatline" key={x.id}>
              <span className={"avatar tone" + (x.user.charCodeAt(0) % 4)}>
                {x.name.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <b>{x.name}</b>
                <time>
                  {new Date(x.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                <p>{x.message}</p>
                <small>
                  {x.moderation === "groq"
                    ? "Groq moderation"
                    : "Local moderation · fallback"}
                </small>
              </div>
            </div>
          ))
        ) : (
          <p className="empty">No messages yet. Start the conversation.</p>
        )}
      </div>
      {!bottom && (
        <button className="jump" onClick={latest}>
          <ArrowDown />
          Latest
        </button>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (msg.trim())
            send({ message: msg }, () => {
              write("");
              latest();
            });
        }}
      >
        <input
          required
          maxLength="280"
          aria-label="Message"
          disabled={busy}
          value={msg}
          onChange={(e) => write(e.target.value)}
          placeholder={connected ? "Write a message…" : "Reconnecting…"}
        />
        <button
          className="send"
          aria-label="Send message"
          disabled={busy || !connected || !msg.trim()}
        >
          <Send />
        </button>
      </form>
      {busy && <small role="status">Checking message…</small>}
      {error}
    </section>
  );
}
function Leaders({ rows }) {
  const { user } = useContext(Session);
  const [all, expand] = useState(false);
  return (
    <section className="panel side" id="leaders">
      <div className="spread">
        <h2>
          <Trophy />
          Leaderboard
        </h2>
        <small>All matches</small>
      </div>
      <ol className="rankings">
        {rows.slice(0, all ? rows.length : 5).map((r, i) => (
          <li key={r._id}>
            <span className="rank">{i + 1}</span>
            <strong className="truncate">{r.name}</strong>
            {user?.id === r._id && <small className="accent">You</small>}
            <b>{r.points} pts</b>
          </li>
        ))}
      </ol>
      {!rows.length && (
        <p className="empty">Predict an over to join the standings.</p>
      )}
      {rows.length > 5 && (
        <button className="switch" onClick={() => expand(!all)}>
          {all ? "Show top five" : "Show all " + rows.length}
          <ChevronRight />
        </button>
      )}
    </section>
  );
}
export function Fans({ game, rows, chat, status, catchingUp }) {
  const connected = status === "Connected";
  return (
    <aside>
      <Predict g={game} connected={connected} catchingUp={catchingUp} />
      <Ask g={game} />
      <Chat chat={chat} connected={connected} />
      <Leaders rows={rows} />
    </aside>
  );
}
