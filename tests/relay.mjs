// Requires isolated MongoDB and Redis on loopback. No external requests.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const mongo = process.env.MONGO_PORT || "27017",
  redis = process.env.RELAY_PORT || "6379";
for (const p of [mongo, redis]) assert(/^\d+$/.test(p));
const env = {
  ...process.env,
  SERVER_ADDRESS: "127.0.0.1",
  JWT_SECRET: randomUUID(),
  ADMIN_EMAIL: "",
  ADMIN_PASSWORD: "",
  GROQ_API_KEY: "",
  VAPID_JWK: "",
  MONGODB_URI:
    "mongodb://127.0.0.1:" + mongo + "/relay_" + randomUUID().slice(0, 8),
  KB_COMPACT_WRITES: "true",
  KB_REDIS_URL: "redis://127.0.0.1:" + redis,
  KB_REDIS_CHANNEL: randomUUID(),
  TICK_MS: "2750",
};
const apps = [],
  sockets = [],
  ports = [18171, 18172];
async function request(port, path, body, token) {
  const res = await fetch("http://127.0.0.1:" + port + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(4000),
  });
  assert.equal(res.status, 200, path);
  return res.json();
}
async function until(fn, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await wait(100);
  }
  throw Error("Relay check timed out");
}
try {
  for (const port of ports) {
    const app = spawn(
      "java",
      [
        "-XX:TieredStopAtLevel=1",
        "-XX:ActiveProcessorCount=2",
        "-Xmx290m",
        "-jar",
        "backend/target/krikbuzz-live.jar",
      ],
      { env: { ...env, PORT: String(port) }, stdio: "ignore" },
    );
    apps.push(app);
    await until(async () => {
      assert.equal(app.exitCode, null);
      try {
        return (await request(port, "health")).status === "ok";
      } catch {
        return false;
      }
    }, 60000);
  }
  const records = ports.map((port) => {
    const ws = new WebSocket(
      "ws://127.0.0.1:" + port + "/ws?matchId=demo&since=0",
    );
    sockets.push(ws);
    const data = { balls: [], chat: [] };
    ws.onmessage = ({ data: msg }) => {
      let b = JSON.parse(msg);
      if (b.type === "ball") data.balls.push(b);
      if (b.type === "chat") data.chat.push(b.message.id);
    };
    return data;
  });
  await until(() => records.every((r) => r.balls.length > 0));
  const fan = await request(ports[0], "auth/signup", {
    email: randomUUID() + "@example.test",
    password: randomUUID(),
    name: "Relay QA",
  });
  const sent = [];
  for (const p of ports)
    sent.push(
      (
        await request(
          p,
          "matches/demo/chat",
          { text: "Good batting " + sent.length },
          fan.token,
        )
      ).id,
    );
  await until(() =>
    records.every((r) => r.chat.length >= 2 && r.balls.length >= 4),
  );
  await wait(300);
  for (const r of records) {
    assert.deepEqual([...r.chat].sort(), [...sent].sort());
    assert.deepEqual(
      r.balls.map((b) => b.seq),
      r.balls.map((_, i) => i + 1),
    );
  }
  assert.deepEqual(records[0].balls.slice(0, 4), records[1].balls.slice(0, 4));
  console.log(
    "Two JVMs, four identical compact deliveries, both chat directions, no duplicates",
  );
} finally {
  for (const s of sockets) s.close();
  for (const app of apps) app.kill();
}
