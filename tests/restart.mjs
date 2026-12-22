import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const env = {
  ...process.env,
  JWT_SECRET: randomUUID(),
  GROQ_API_KEY: "",
  ADMIN_EMAIL: "",
  PORT: "18084",
  TICK_MS: "60000",
  MONGODB_URI:
    "mongodb://127.0.0.1:" +
    (process.env.MONGO_PORT || 27017) +
    "/restart_" +
    randomUUID().slice(0, 8),
};
async function run(second) {
  const app = spawn("java", ["-jar", "backend/target/krikbuzz-live.jar"], {
    env,
    stdio: "inherit",
  });
  try {
    for (let i = 0; i < 200; i++) {
      await wait(250);
      if (app.exitCode !== null) throw Error("boot failed");
      try {
        const g = (
          await (await fetch("http://127.0.0.1:18084/api/matches")).json()
        ).matches[0];
        if (second || g.seq > 0) return g;
      } catch {}
    }
    throw Error("no state");
  } finally {
    if (app.exitCode === null) {
      const done = once(app, "exit");
      app.kill();
      await done;
    }
  }
}
const saved = await run(false);
const restored = await run(true);
assert.deepEqual(restored, saved);
console.log("Restart restored complete snapshot", saved.seq);
