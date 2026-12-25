// Run from the repository root with MongoDB and a preview on localhost:5196.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { once } from "node:events";
const port = process.env.MONGO_PORT || 27017;
assert(/^\d+$/.test(port));
const env = {
  ...process.env,
  PORT: "18085",
  TEST_URL: "http://127.0.0.1:18085",
  UI_URL: "http://localhost:5196",
  FRONTEND_URL: "http://localhost:5196",
  SERVER_ADDRESS: "127.0.0.1",
  MONGODB_URI:
    "mongodb://127.0.0.1:" + port + "/qa_" + randomUUID().slice(0, 8),
  ADMIN_EMAIL: "qa@example.test",
  ADMIN_PASSWORD: randomUUID(),
  JWT_SECRET: randomUUID(),
  GROQ_API_KEY: "",
  TICK_MS: "2750",
  FIRST_TICK_MS: "2500",
};
const active = new Set();
async function boot(serverPort, seconds = 900) {
  let start = Date.now();
  const child = spawn(
    "java",
    [
      "-XX:TieredStopAtLevel=1",
      "-Xmx320m",
      "-XX:ActiveProcessorCount=2",
      "-jar",
      "backend/target/krikbuzz-live.jar",
    ],
    {
      env: {
        ...env,
        PORT: String(serverPort),
        ACCESS_SECONDS: String(seconds),
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  active.add(child);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (data) => {
      for (const l of String(data).split("\n"))
        if (/ERROR|Caused by:/.test(l))
          console.log(l.split(": ").slice(0, 1).join("").slice(0, 105));
    });
  for (let i = 0; i < 360; i++) {
    await wait(250);
    assert.equal(child.exitCode, null);
    try {
      const r = await fetch("http://127.0.0.1:" + serverPort + "/api/health");
      if (r.ok) {
        assert.deepEqual(await r.json(), { status: "ok" });
        console.log("Started", serverPort, Date.now() - start, "ms");
        return child;
      }
    } catch {}
  }
  throw Error("Start timed out");
}
async function stop(c) {
  active.delete(c);
  if (c.exitCode === null) {
    const end = once(c, "exit");
    c.kill();
    await end;
  }
}
let failed = [];
try {
  const a = await boot(18085);
  for (const file of process.argv.length > 2
    ? process.argv.slice(2)
    : [
        "tests/public.mjs",
        "tests/predictions.mjs",
        "tests/live.mjs",
        "tests/cycle.mjs",
        "tests/replay-sync.mjs",
        "tests/sync.mjs",
        "tests/chat-browser.mjs",
        "frontend/dashboard.test.mjs",
        "tests/sessions.mjs",
        "tests/browser.mjs",
      ]) {
    console.log("Running", file);
    const child = spawn(process.execPath, [file], { env, stdio: "inherit" });
    const [code] = await once(child, "exit");
    if (code !== 0) failed.push(file);
  }
  const state = async () =>
    (await (await fetch(env.TEST_URL + "/api/matches")).json()).matches[0];
  const signup = await fetch(env.TEST_URL + "/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Restart",
      email: randomUUID() + "@example.test",
      password: randomUUID(),
    }),
  });
  const cookie = signup.headers.get("set-cookie").split(";")[0];
  const before = await state();
  await stop(a);
  await boot(18085, 2);
  const now = await state();
  assert(now.seq >= before.seq);
  if (now.seq === before.seq) assert.deepEqual(now, before);
  const refresh = () =>
    fetch(env.TEST_URL + "/api/auth/refresh", {
      method: "POST",
      headers: { Cookie: cookie, "X-KB-Session": "1" },
    });
  const access = async (token) =>
    (
      await fetch(env.TEST_URL + "/api/matches/demo/predictions", {
        headers: { Authorization: "Bearer " + token },
      })
    ).status;
  const old = (await (await refresh()).json()).token;
  assert.equal(await access(old), 200);
  await wait(3100);
  assert.equal(await access(old), 401);
  const fresh = (await (await refresh()).json()).token;
  assert.equal(await access(fresh), 200);
  await fetch(env.TEST_URL + "/api/auth/logout", {
    method: "POST",
    headers: { Cookie: cookie, "X-KB-Session": "1" },
  });
  assert.equal(await access(fresh), 401);
  assert.equal((await refresh()).status, 401);
  console.log("Restart, match recovery, expiry, refresh and revocation OK");
  await boot(18087);
  await wait(1000);
  const follower = (
    await (await fetch("http://127.0.0.1:18087/api/matches")).json()
  ).matches[0];
  const leader = await state();
  console.log("Replica heads", leader.seq, follower.seq);
  const since = Math.max(0, Math.min(leader.seq, follower.seq) - 1);
  const read = (p) =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(
          "ws://127.0.0.1:" + p + "/ws?matchId=demo&since=" + since,
        ),
        rows = [];
      const timer = setTimeout(() => {
        ws.close();
        reject(
          Error(
            "two-instance stream " +
              p +
              " received " +
              rows.map((x) => x[0]).join(","),
          ),
        );
      }, 32000);
      ws.onclose = (e) => {
        if (rows.length !== 8) console.log("early socket close", p, e.code);
      };
      ws.onmessage = (e) => {
        let b = JSON.parse(e.data);
        if (b.type === "ball") {
          rows.push([
            b.seq,
            b.timestamp,
            b.outcome,
            b.state.cycle,
            b.state.innings,
            b.state.predictionWindow,
            b.state.first.runs,
            b.state.second.runs,
          ]);
          if (rows.length === 8) {
            clearTimeout(timer);
            ws.close();
            resolve(rows);
          }
        }
      };
    });
  const [left, right] = await Promise.all([read(18085), read(18087)]);
  assert.deepEqual(left, right);
  left.forEach(([seq, t], i) => {
    assert.equal(seq, since + i + 1);
    if (i) assert(t - left[i - 1][1] > 2000);
  });
  console.log(
    "Two separate JVMs, identical 8 consecutive deliveries",
    left.map((x) => x[0]),
  );
  assert.deepEqual(failed, []);
} finally {
  await Promise.all([...active].map(stop));
}
