import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const atlas = process.env.ATLAS_TEST_URI;
if (atlas && !/^mongodb\+srv:\/\/[^/]+\.mongodb\.net\/krikbuzz\?/.test(atlas))
  throw Error("Atlas database krikbuzz required");
const env = {
  ...process.env,
  JWT_SECRET: randomUUID(),
  GROQ_API_KEY: "",
  ADMIN_EMAIL: "",
  PORT: "18084",
  TICK_MS: "60000",
  FIRST_TICK_MS: "4000",
  SERVER_ADDRESS: "127.0.0.1",
  MONGODB_URI:
    atlas ||
    "mongodb://127.0.0.1:" +
      (process.env.MONGO_PORT || 27017) +
      "/restart_" +
      randomUUID().slice(0, 8),
};
async function run(second) {
  let before;
  const app = spawn("java", ["-jar", "backend/target/krikbuzz-live.jar"], {
    env: { ...env, FIRST_TICK_MS: second ? "60000" : "4000" },
    stdio: atlas ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  let reason = "boot failed";
  if (atlas) {
    const classify = (data) => {
      const s = String(data);
      if (/MongoSecurityException|Authentication failed/.test(s))
        reason = "Atlas authentication rejected";
      else if (
        /UnknownHostException|Unable to look up SRV|DNSNameNotFound|NamingException|DNS error/i.test(
          s,
        )
      )
        reason = "Atlas DNS lookup failed";
      else if (/SSLHandshakeException/.test(s))
        reason = "Atlas TLS handshake failed";
      else if (/MongoTimeoutException/.test(s) && reason === "boot failed")
        reason = "Atlas server selection timeout";
      else if (/not authorized on/.test(s))
        reason = "Atlas role denied the operation";
    };
    app.stdout.on("data", classify);
    app.stderr.on("data", classify);
  }
  try {
    for (let i = 0; i < 720; i++) {
      await wait(250);
      if (app.exitCode !== null) throw Error(reason);
      try {
        const g = (
          await (await fetch("http://127.0.0.1:18084/api/matches")).json()
        ).matches[0];
        if (g.paused) return { paused: true };
        if (before === undefined) before = atlas ? g.seq : 0;
        if (second || g.seq > before) {
          const replay = await (
            await fetch(
              "http://127.0.0.1:18084/api/matches/demo/balls?since=" +
                (g.seq - 1),
            )
          ).json();
          return { game: g, ball: replay.balls[0] };
        }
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
if (saved.paused)
  throw Error("Existing simulator is paused. Resume before verification.");
const restored = await run(true);
assert(saved.ball);
assert.equal(saved.ball.seq, saved.game.seq);
assert.deepEqual(restored, saved);
console.log(
  "Restart restored complete snapshot",
  atlas ? "Atlas" : "local",
  saved.game.seq,
);
