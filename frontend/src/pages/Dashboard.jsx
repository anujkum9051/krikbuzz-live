import React, { useState } from "react";
import { current, overs } from "../utils/score";
import { Radio, ChartNoAxesColumn, ChevronRight } from "lucide-react";
import { Fans } from "../features/Fans";
function Card({ team: t, bowl }) {
  return (
    <section className="overflow-auto">
      <h2>
        {t.team} · {t.runs}/{t.wickets}
      </h2>
      <table>
        <thead>
          <tr>
            {["Batter", "R", "B", "4s", "6s", "SR"].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.players.map((p, i) => (
            <tr key={p.name}>
              <td>
                {p.name}{" "}
                {p.out ? " · out" : i === t.striker && !t.done ? "*" : ""}
              </td>
              <td>{p.runs}</td>
              <td>{p.balls}</td>
              <td>{p.fours}</td>
              <td>{p.sixes}</td>
              <td>{p.balls ? ((100 * p.runs) / p.balls).toFixed(1) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Extras {t.extras} · {overs(t.legal)} overs
      </p>
      <table>
        <thead>
          <tr>
            {["Bowler", "O", "R", "W", "Econ"].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bowl.players
            .filter((p) => p.legal || p.conceded)
            .map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td>{overs(p.legal)}</td>
                <td>{p.conceded}</td>
                <td>{p.wickets}</td>
                <td>
                  {p.legal ? ((6 * p.conceded) / p.legal).toFixed(2) : "–"}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  );
}
export default function Dashboard(props) {
  const { game: g, balls } = props,
    f = current(g),
    [card, tab] = useState(false);
  return (
    <main>
      <div className="min-w-0">
        <section className="hero">
          <div className="flex items-center gap-3">
            <strong>
              <Radio size={15} />{" "}
              {props.status !== "Connected"
                ? "LAST SCORE"
                : g.paused
                  ? "PAUSED"
                  : g.result
                    ? "FINAL"
                    : "LIVE"}
            </strong>{" "}
            T20 • MATCH {g.cycle} • INNINGS {g.innings}
          </div>
          {[g.first, g.second].map((t, i) => (
            <div key={t.team} className={"team " + (t !== f ? "muted" : "")}>
              <i>{i ? "DF" : "MT"}</i>
              <div className="grow">
                {t.team}
                <small className="block">
                  {!i || g.innings === 2
                    ? overs(t.legal) + " / 20 overs"
                    : "Yet to bat"}
                </small>
              </div>
              <b>{!i || g.innings === 2 ? t.runs + "/" + t.wickets : "—"}</b>
            </div>
          ))}
          <div className="border-t border-white/20 pt-4">
            {g.result ||
              (g.target
                ? "Delhi need " +
                  (g.target - g.second.runs) +
                  " from " +
                  (120 - g.second.legal) +
                  " balls"
                : "Mumbai batting first")}{" "}
            · CRR {f.legal ? ((6 * f.runs) / f.legal).toFixed(2) : "0.00"}
          </div>
        </section>
        <section>
          <div className="flex flex-wrap gap-2 items-center">
            <b className="mr-2">This over</b>
            {f.over.map((x, i) => (
              <span key={i} className={"ball b" + x}>
                {x}
              </span>
            ))}
            <b className="ml-auto">{f.overRuns} runs</b>
          </div>
          {!f.done && (
            <div className="flex flex-wrap gap-4 border-t border-gray-100 mt-4 pt-4">
              {[f.striker, f.partner].map((i) => (
                <span key={i}>
                  {f.players[i].name}
                  {i === f.striker ? " * " : " "}
                  <b>{f.players[i].runs}</b> ({f.players[i].balls})
                </span>
              ))}
              {f.freeHit && <b>Free hit</b>}
            </div>
          )}
        </section>
        {props.summaries
          .filter((s) => s.cycle === g.cycle)
          .map((s) => (
            <section key={s.id}>
              <h2>Innings {s.innings} highlights</h2>
              {s.highlights.map((x) => (
                <p key={x}>{x}</p>
              ))}
              <small>{s.source}</small>
            </section>
          ))}
        <nav>
          <button className={!card ? "active" : ""} onClick={() => tab(false)}>
            <Radio size={18} /> Commentary
          </button>
          <button className={card ? "active" : ""} onClick={() => tab(true)}>
            <ChartNoAxesColumn size={18} /> Scorecard
          </button>
        </nav>
        {card ? (
          <>
            <Card team={g.first} bowl={g.second} />
            {g.innings === 2 && <Card team={g.second} bowl={g.first} />}
          </>
        ) : (
          <section className="feed">
            {!balls.length && "Waiting for the first delivery…"}
            {balls.map((b) => (
              <article key={b.seq}>
                <div>
                  <b>{b.label}</b>
                  <small className="block">IN {b.innings}</small>
                </div>
                <span className={"ball b" + b.outcome}>{b.outcome}</span>
                <div>
                  {b.commentary}
                  <small className="block">
                    {b.source === "groq" ? "Groq AI" : "Score fallback"} ·{" "}
                    {current(b.state).runs}/{current(b.state).wickets}
                  </small>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
      <Fans {...props} />
    </main>
  );
}
