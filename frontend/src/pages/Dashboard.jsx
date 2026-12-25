import React, { useState } from "react";
import {
  Activity,
  ChartNoAxesColumn,
  Table2,
  Radio,
  Sparkles,
  Filter,
  ChevronDown,
} from "lucide-react";
import { current, overs } from "../utils/score";
import { Fans } from "../features/Fans";
import Stadium from "../components/Stadium";
import Crest from "../components/Crest";
const rate = (runs, balls) => (balls ? ((6 * runs) / balls).toFixed(2) : "—");
const strike = (p) => (p.balls ? ((100 * p.runs) / p.balls).toFixed(1) : "—");
const runs = (n) => n + " run" + (n === 1 ? "" : "s");
function Delivery({ code }) {
  return (
    <span
      className={"ball b" + code}
      title={
        { Wd: "Wide", Nb: "No-ball", W: "Wicket", 0: "Dot ball" }[code] ||
        runs(code)
      }
    >
      {code === "0" ? "•" : code}
    </span>
  );
}
function Board({ g, status }) {
  const f = current(g),
    remaining = 120 - g.second.legal,
    required = Math.max(0, g.target - g.second.runs);
  const message =
    g.result ||
    (g.target
      ? g.second.team +
        " need " +
        runs(required) +
        " from " +
        remaining +
        " ball" +
        (remaining === 1 ? "" : "s")
      : g.first.team + " batting first");
  const stage =
    status !== "Connected"
      ? "LAST SCORE"
      : g.result
        ? "Final"
        : g.paused
          ? "Paused"
          : "Live";
  const empty = Math.max(
    0,
    6 - f.over.filter((x) => !["Wd", "Nb"].includes(x)).length,
  );
  return (
    <section className="panel scoreboard" aria-label="Live match score">
      <div className="pitch">
        <Stadium />
        <div className="fixture">
          <span className={"live-tag " + (stage === "Live" ? "now" : "")}>
            <i />
            {stage}
          </span>
          <b>T20</b>
          <span>Match {g.cycle}</span>
          <span>{g.innings === 1 ? "1st" : "2nd"} innings</span>
          <span>Simulated</span>
        </div>
        <div className="teams">
          {[g.first, g.second].map((t, i) => {
            const batting = t === f && !t.done,
              started = i === 0 || g.innings === 2;
            return (
              <div
                className={"team " + (batting ? "batting" : "")}
                key={t.team}
              >
                <Crest away={t.team === "Delhi Falcons"} />
                <span className="name">
                  {t.team}
                  {batting && (
                    <svg
                      className="bat"
                      viewBox="0 0 24 24"
                      aria-label="Batting"
                      role="img"
                    >
                      <path
                        d="M2 16 13 5l6 6L8 22H5l-3-3zm13-11 5-5 4 4-5 5z"
                        fill="currentColor"
                      />
                    </svg>
                  )}
                </span>
                {started ? (
                  <div className="score">
                    <strong>
                      {t.runs}
                      <span>/</span>
                      {t.wickets}
                    </strong>
                    <small>({overs(t.legal)} ov)</small>
                  </div>
                ) : (
                  <span className="waiting">Yet to bat</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="situation">
          <span aria-live="polite">
            {message}
            {g.tossWinner && (
              <small key={g.cycle} className="toss">
                {g.innings === 1 && g.first.legal < 6 && "New match · "}
                {g.tossWinner} won the toss and chose to {g.decision}
                {g.previousResult && " · Previous match: " + g.previousResult}
              </small>
            )}
          </span>
          <div className="rates">
            <span>
              CRR <b>{rate(f.runs, f.legal)}</b>
            </span>
            {!!g.target && (
              <>
                <span>
                  Target <b>{g.target}</b>
                </span>
                {!g.result && (
                  <span>
                    RRR <b>{rate(required, remaining)}</b>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="over">
        <div className="over-label">This over</div>
        <div className="deliveries">
          {f.over.map((x, i) => (
            <Delivery key={i} code={x} />
          ))}
          {!f.done &&
            Array.from({ length: empty }, (_, i) => (
              <span className="ball unbowled" key={"e" + i} />
            ))}
        </div>
        {f.freeHit && !f.done && <small className="accent">Free hit</small>}
        <strong>{runs(f.overRuns)}</strong>
      </div>
    </section>
  );
}
function Figures({ team, bowling, compact = false, bowler }) {
  const list = bowling
    ? team.players.filter((p) =>
        compact ? p.name === bowler : p.legal || p.conceded,
      )
    : compact
      ? [team.players[team.striker], team.players[team.partner]]
      : team.players;
  if (!list.length) return null;
  const headers = bowling
    ? ["Bowler", "O", "R", "W", "Econ"]
    : ["Batter", "R", "B", "4s", "6s", "SR"];
  return (
    <table className={bowling ? "bowling" : ""}>
      <thead>
        <tr>
          {headers.map((h) => (
            <th scope="col" key={h}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.map((p) => (
          <tr key={p.name}>
            <th scope="row">
              {p.name}
              {!bowling &&
                (p.out ? (
                  <small> out</small>
                ) : team.players[team.striker] === p && !team.done ? (
                  <span className="accent"> *</span>
                ) : null)}
            </th>
            {(bowling
              ? [
                  overs(p.legal),
                  p.conceded,
                  p.wickets,
                  rate(p.conceded, p.legal),
                ]
              : [p.runs, p.balls, p.fours, p.sixes, strike(p)]
            ).map((n, i) => (
              <td key={i}>{n}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Card({ team: t, bowl }) {
  return (
    <div className="card-details">
      <div className="card-title spread">
        <h3>{t.team}</h3>
        <strong>
          {t.runs}/{t.wickets} <small>({overs(t.legal)} ov)</small>
        </strong>
      </div>
      <Figures team={t} />
      <div className="spread total">
        <span>
          Extras <b>{t.extras}</b>
        </span>
        <span>
          Run rate <b>{rate(t.runs, t.legal)}</b>
        </span>
      </div>
      <Figures bowling team={bowl} />
    </div>
  );
}
function Commentary({ balls }) {
  const [filter, choose] = useState("All balls");
  const selected = balls.filter(
    (b) =>
      filter === "All balls" ||
      (filter === "Wickets"
        ? b.outcome === "W"
        : ["4", "6"].includes(b.outcome)),
  );
  return (
    <>
      <div className="feed-head spread">
        <h2>
          <Radio />
          Live commentary
        </h2>
        <label className="select">
          <Filter />
          <select
            aria-label="Filter deliveries"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            {["All balls", "Boundaries", "Wickets"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="feed" tabIndex="0" aria-label="Recent deliveries">
        {!selected.length && (
          <p className="empty">
            {balls.length
              ? "No " +
                filter.toLowerCase() +
                " in the latest " +
                balls.length +
                " deliveries."
              : "Waiting for the first delivery."}
          </p>
        )}
        {selected.map((b) => (
          <article key={b.seq} data-seq={b.seq}>
            <div className="label">
              {b.label}
              <small>IN {b.innings}</small>
            </div>
            <Delivery code={b.outcome} />
            <div className="call">
              <p>{b.commentary}</p>
              <small className={b.source === "groq-line" ? "accent" : ""}>
                {b.source === "groq-line" ? (
                  <>
                    <Sparkles /> Groq AI
                  </>
                ) : b.source === "groq" ? ("AI-selected opening") : b.source === "cached" ? (
                  "Cached opening · fallback"
                ) : (
                  "Score fallback"
                )}
              </small>
            </div>
            <b className="snapshot">
              {current(b.state).runs}/{current(b.state).wickets}
            </b>
          </article>
        ))}
      </div>
    </>
  );
}
function Insights({ g, balls, summaries }) {
  const f = current(g),
    batters = f.players;
  const boundary = batters.reduce(
    (total, p) => total + p.fours * 4 + p.sixes * 6,
    0,
  );
  const best = [...batters].sort((a, b) => b.runs - a.runs)[0];
  const series = balls
    .filter((b) => b.innings === g.innings)
    .slice(0, 24)
    .reverse();
  return (
    <div className="insights">
      <h2>
        <Activity />
        Innings {g.innings} analysis
      </h2>
      <div className="facts">
        <p>
          Top score<b>{best.runs ? best.name + " · " + best.runs : "—"}</b>
        </p>
        <p>
          Boundary runs<b>{boundary}</b>
        </p>
        <p>
          Extras<b>{f.extras}</b>
        </p>
      </div>
      {series.length > 0 && (
        <>
          <h3>Last {series.length} deliveries</h3>
          <div className="chart">
            {series.map((b) => (
              <span
                key={b.seq}
                title={b.label + " · " + b.commentary}
                className={"b" + b.outcome}
                style={{ height: 8 + b.runs * 11 + "px" }}
              >
                <small>{b.outcome}</small>
              </span>
            ))}
          </div>
        </>
      )}
      {summaries.length ? (
        <h2>
          <Sparkles />
          Innings highlights
        </h2>
      ) : (
        <p className="empty">
          Three highlights will appear after each innings.
        </p>
      )}
      {summaries.map((s) => (
        <div key={s.id} className="recap">
          <h3>
            Innings {s.innings}{" "}
            <small>
              {s.source === "groq" ? "Groq AI" : "Factual fallback"}
            </small>
          </h3>
          {s.highlights.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      ))}
    </div>
  );
}
export default function Dashboard(props) {
  const { game: g, balls, status } = props,
    f = current(g),
    [view, tab] = useState("Commentary");
  const opponent = g.innings === 1 ? g.second : g.first;
  const summaries = props.summaries.filter((s) => s.cycle === g.cycle);
  return (
    <main>
      <div className="match-column">
        <Board g={g} status={status} />
        {!f.done && (
          <section className="panel figures" aria-label="At the crease">
            <Figures team={f} compact />
            <Figures
              team={opponent}
              bowling
              compact
              bowler={balls[0]?.bowler}
            />
          </section>
        )}
        <section className="panel match-data">
          <div className="tabs">
            {[
              ["Commentary", Radio],
              ["Scorecard", Table2],
              ["Insights", ChartNoAxesColumn],
            ].map(([title, Icon]) => (
              <button
                key={title}
                aria-pressed={view === title}
                onClick={() => tab(title)}
              >
                <Icon />
                {title}
                {title === "Insights" && !!summaries.length && <i />}
              </button>
            ))}
          </div>
          {view === "Scorecard" ? (
            <>
              <Card team={g.first} bowl={g.second} />
              {g.innings === 2 && <Card team={g.second} bowl={g.first} />}
            </>
          ) : view === "Insights" ? (
            <Insights g={g} balls={balls} summaries={summaries} />
          ) : (
            <Commentary balls={balls} />
          )}
        </section>
      </div>
      <Fans {...props} />
    </main>
  );
}
