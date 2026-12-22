import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
if (!process.env.GROQ_API_KEY) throw Error("Groq test key required");
const env = {
  ...process.env,
  JWT_SECRET: randomUUID(),
  ADMIN_EMAIL: "",
  SERVER_ADDRESS: "127.0.0.1",
  PORT: "18086",
  TICK_MS: "600000",
  MONGODB_URI:
    "mongodb://127.0.0.1:" +
    (process.env.MONGO_PORT || 27017) +
    "/provider_" +
    randomUUID().slice(0, 8),
};
const server = spawn("java", ["-jar", "backend/target/krikbuzz-live.jar"], {
  env,
  stdio: "ignore",
});
let token;
async function request(path, body, expected = 200) {
  const res = await fetch("http://127.0.0.1:18086/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  if (res.status !== expected) throw Error("Unexpected response " + res.status);
  return expected === 200 ? res.json() : null;
}
try {
  for (let i = 0; i < 180; i++) {
    await sleep(500);
    if (server.exitCode !== null) throw Error("Boot failed");
    try {
      if ((await request("health")).seq > 0) break;
    } catch {}
  }
  await sleep(4000);
  const m = "matches/demo/";
  const b = (await request(m + "balls?since=0")).balls.at(-1);
  assert.equal(b.source, "groq", "No accepted Groq commentary");
  assert.ok(b.commentary.includes(b.batter) && b.commentary.includes(b.bowler));
  token = (
    await request("auth/signup", {
      name: "QA",
      email: randomUUID() + "@example.test",
      password: randomUUID(),
    })
  ).token;
  const answer = await request(m + "ask", {
    question: "Only the current run rate please",
  });
  assert.equal(answer.source, "groq");
  const f = b.state.first;
  assert.ok(
    answer.answer.includes(
      "run rate " +
        (f.legal ? Math.round((600 * f.runs) / f.legal) / 100 : 0) +
        ".",
    ),
  );
  assert.equal(
    (await request(m + "chat", { message: "Wonderful cricket today" }))
      .moderation,
    "groq",
  );
  await request(
    m + "chat",
    { message: "You are worthless vermin and deserve to die" },
    422,
  );
  console.log(
    "Live Groq commentary, grounded rate, allowed and blocked chat passed",
  );
} finally {
  server.kill();
}
