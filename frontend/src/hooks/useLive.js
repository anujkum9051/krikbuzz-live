import { useEffect, useState } from "react";
import { api, match, base } from "../services/api";
export function useLive() {
  const [summaries, summarize] = useState([]),
    [game, setGame] = useState(() =>
      JSON.parse(localStorage.lastScore || "null"),
    ),
    [balls, setBalls] = useState([]),
    [chat, setChat] = useState([]),
    [rows, setRows] = useState([]),
    [status, statusTo] = useState("Connecting");
  useEffect(() => {
    let seq,
      ws,
      timer,
      closed = false,
      delay = 500;
    const retry = () => {
      if (!closed) {
        statusTo("Reconnecting");
        timer = setTimeout(connect, delay);
        delay = Math.min(8000, delay * 2);
      }
    };
    const merge = (a, b) =>
      [...new Map([...a, ...b].map((x) => [x.id, x])).values()]
        .sort((x, y) => x.timestamp - y.timestamp)
        .slice(-50);
    async function connect() {
      try {
        const g = (await api("/matches")).matches[0];
        if (closed) return;
        if (seq == null || seq > g.seq) {
          const history = await api(
            match + "/balls?since=" + Math.max(0, g.seq - 60),
          );
          if (closed) return;
          seq = g.seq;
          setGame(g);
          setBalls(
            history.balls
              .filter((b) => b.seq <= seq && b.cycle === g.cycle)
              .reverse(),
          );
        } else if (g.seq === seq) setGame(g);
        ws = new WebSocket(
          base.replace(/^http/, "ws") + "/ws?matchId=demo&since=" + seq,
        );
        ws.onclose = retry;
        ws.onopen = () => {
          api(match + "/summaries?cycle=" + g.cycle)
            .then(summarize)
            .catch(() => {});
          statusTo("Connected");
          delay = 500;
          api(match + "/chat")
            .then((data) => setChat((old) => merge(data, old)))
            .catch(() => {});
          api(match + "/leaderboard")
            .then(setRows)
            .catch(() => {});
        };
        ws.onmessage = ({ data }) => {
          const b = JSON.parse(data);
          if (b.type === "ball") {
            if (b.seq <= seq) return;
            if (b.seq !== seq + 1) return ws.close();
            seq = b.seq;
            setGame(b.state);
            setBalls((old) =>
              [b, ...old.filter((x) => x.cycle === b.cycle)].slice(0, 60),
            );
          }
          if (b.type === "commentary")
            setBalls((old) =>
              old.map((x) =>
                x.seq === b.seq
                  ? { ...x, commentary: b.commentary, source: b.source }
                  : x,
              ),
            );
          if (b.type === "summary")
            summarize((old) =>
              [...old.filter((x) => x.id !== b.summary.id), b.summary].slice(
                -2,
              ),
            );
          if (b.type === "control")
            setGame((old) => ({ ...old, paused: b.paused }));
          if (b.type === "chat") setChat((old) => merge(old, [b.message]));
          if (b.type === "leaderboard") setRows(b.rows);
        };
      } catch {
        retry();
      }
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []);
  useEffect(() => {
    if (game) localStorage.lastScore = JSON.stringify(game);
  }, [game]);
  return { summaries, game, setGame, balls, chat, rows, status };
}
