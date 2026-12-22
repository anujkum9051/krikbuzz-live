import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const base = process.env.TEST_URL || "http://127.0.0.1:8088";
const demo = "/api/matches/demo";
async function read(path) {
  const res = await fetch(base + path, { signal: AbortSignal.timeout(12000) });
  assert.equal(res.status, 200, path);
  return res.json();
}
assert.equal((await read("/api/health")).status, "ok");
const g = (await read("/api/matches")).matches[0];
assert.equal(g.id, "demo");
const page = await read(demo + "/balls?since=" + Math.max(0, g.seq - 5));
assert(Array.isArray(page.balls));
assert(Array.isArray(await read(demo + "/leaderboard")));
assert(Array.isArray(await read(demo + "/chat")));
for (const path of ["predictions", "simulate", "chat", "ask"]) {
  const r = await fetch(base + demo + "/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(r.status, 401, path);
}
const socket = new WebSocket(
  base.replace(/^http/, "ws") + "/ws?matchId=demo&since=" + g.seq,
);
let next = g.seq + 1;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("No consecutive live events")),
      20000,
    );
    socket.onerror = () => {
      clearTimeout(timer);
      reject(Error("WebSocket failed"));
    };
    socket.onmessage = ({ data }) => {
      const b = JSON.parse(data);
      if (b.type !== "ball") return;
      if (!Number.isInteger(b.seq) || b.seq !== next++) {
        clearTimeout(timer);
        reject(Error("Unexpected sequence"));
      }
      if (next === g.seq + 4) {
        clearTimeout(timer);
        resolve();
      }
    };
  });
} finally {
  socket.close();
}
console.log("Public endpoints, write protection and three live events passed");
