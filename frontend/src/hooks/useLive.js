import { useEffect, useState } from "react";
import { api, match, base } from "../services/api";
import { deliveryStream, advance } from "./deliveryStream";

const merge = (a, b) =>
  [...new Map([...a, ...b].map((x) => [x.id, x])).values()]
    .sort((x, y) => x.timestamp - y.timestamp)
    .slice(-50);

export function useLive() {
  const [summaries, summarize] = useState([]),
    [view, setView] = useState(() => ({
      game: JSON.parse(localStorage.lastScore || "null"),
      balls: [],
    })),
    [chat, setChat] = useState([]),
    [rows, setRows] = useState([]),
    [catchingUp, setCatchingUp] = useState(false),
    [status, statusTo] = useState("Connecting");
  useEffect(() => {
    let stream,
      ws,
      timer,
      closed = false,
      delay = 500,
      head = 0;
    let control,
      pendingRows,
      rowVersion = 0;
    function busy(queued) {
      setCatchingUp(queued || stream.visible < head);
    }
    function pauseAt(seq, paused) {
      if (seq > stream.visible) control = { seq, paused };
      else if (seq === stream.visible)
        setView((v) => ({ ...v, game: { ...v.game, paused } }));
    }
    function display(ball) {
      const next =
        control?.seq === ball.seq
          ? { ...ball, state: { ...ball.state, paused: control.paused } }
          : ball;
      setView((v) => advance(v, next));
      if (pendingRows && pendingRows.seq <= ball.seq) {
        setRows(pendingRows.rows);
        pendingRows = null;
      }
    }
    const retry = () => {
      if (closed || timer != null) return;
      statusTo("Reconnecting");
      timer = setTimeout(connect, delay);
      delay = Math.min(8000, delay * 2);
    };
    async function connect() {
      timer = null;
      try {
        const g = (await api("/matches")).matches[0];
        if (closed) return;
        if (!stream) {
          const history = await api(
            match + "/balls?since=" + Math.max(0, g.seq - 60),
          );
          if (closed) return;
          const balls = history.balls
            .filter((b) => b.seq <= g.seq && b.cycle === g.cycle)
            .reverse();
          if (g.seq && balls[0]?.seq !== g.seq) return retry();
          setView({ game: g, balls });
          stream = deliveryStream(g.seq, display, busy);
        }
        // Never move the cursor backwards if a reconnect hits a lagging replica.
        if (g.seq < stream.cursor) return retry();
        head = g.seq;
        pauseAt(g.seq, g.paused);
        busy(stream.visible < stream.cursor);
        const socket = new WebSocket(
          base.replace(/^http/, "ws") +
            "/ws?matchId=demo&since=" +
            stream.cursor,
        );
        ws = socket;
        const active = () =>
          !closed && ws === socket && socket.readyState === WebSocket.OPEN;
        socket.onclose = () => {
          if (ws !== socket) return;
          ws = null;
          retry();
        };
        socket.onopen = () => {
          if (!active()) return;
          statusTo("Connected");
          api(match + "/summaries?cycle=" + g.cycle)
            .then((data) => {
              if (active())
                summarize((old) =>
                  [...new Map([...data, ...old].map((s) => [s.id, s])).values()]
                    .sort((a, b) => a.cycle - b.cycle || a.innings - b.innings)
                    .slice(-2),
                );
            })
            .catch(() => {});
          api(match + "/chat")
            .then((data) => {
              if (active()) setChat((old) => merge(data, old));
            })
            .catch(() => {});
          const version = rowVersion;
          api(match + "/leaderboard")
            .then((data) => {
              if (!active() || version !== rowVersion) return;
              if (stream.visible < head)
                pendingRows = { seq: head, rows: data };
              else setRows(data);
            })
            .catch(() => {});
        };
        socket.onmessage = ({ data }) => {
          if (!active()) return;
          let b;
          try {
            b = JSON.parse(data);
          } catch {
            return socket.close();
          }
          if (b.type === "ball") {
            if (!stream.push(b)) return socket.close();
            delay = 500;
          }
          if (b.type === "commentary" && !stream.patch(b)) {
            setView((v) => ({
              ...v,
              balls: v.balls.map((x) =>
                x.seq === b.seq
                  ? { ...x, commentary: b.commentary, source: b.source }
                  : x,
              ),
            }));
          }
          if (b.type === "summary")
            summarize((old) =>
              [...old.filter((x) => x.id !== b.summary.id), b.summary].slice(
                -2,
              ),
            );
          if (b.type === "control") pauseAt(b.seq ?? stream.cursor, b.paused);
          if (b.type === "chat") setChat((old) => merge(old, [b.message]));
          if (b.type === "predictionChanged")
            window.dispatchEvent(
              new CustomEvent("predictionChanged", { detail: b.user }),
            );
          if (b.type === "leaderboard") {
            rowVersion++;
            if (b.seq > stream.visible) pendingRows = b;
            else setRows(b.rows);
          }
        };
      } catch {
        retry();
      }
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      stream?.stop();
      ws?.close();
    };
  }, []);
  useEffect(() => {
    if (view.game) localStorage.lastScore = JSON.stringify(view.game);
  }, [view.game]);
  return { summaries, ...view, chat, rows, status, catchingUp };
}
