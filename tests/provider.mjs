import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
if (!process.env.GROQ_API_KEY) throw Error("Groq test key required");
const env = {
  ...process.env,
  JWT_SECRET: randomUUID(),
  ADMIN_EMAIL: "provider@example.test",
  ADMIN_PASSWORD: randomUUID(),
  SERVER_ADDRESS: "127.0.0.1",
  PORT: "18086",
  TICK_MS: "600000",
  // Keep accelerated innings within six real provider calls, including two
  // commentary batches, the question, two moderation calls and one recap.
  GROQ_RPD: "6",
  GROQ_RPM: "10",
  MONGODB_URI:
    "mongodb://127.0.0.1:" +
    (process.env.MONGO_PORT || 27017) +
    "/provider_" +
    randomUUID().slice(0, 8),
};
const server = spawn(
  "java",
  ["-Dkrikbuzz.qa=true", "-jar", "backend/target/krikbuzz-live.jar"],
  {
    env,
    stdio: ["ignore", "pipe", "ignore"],
  },
);
server.stdout.on("data", (chunk) => {
  for (const row of chunk.toString().split(/\r?\n/))
    if (
      /^Provider (HTTP \d{3} (Compose|Answer|Build|Classify)|failure [A-Za-z]+|recap limited)$/.test(
        row,
      )
    )
      console.log("Live Groq", row);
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
      if ((await request("matches")).matches[0].seq > 0) break;
    } catch {}
  }
  const m = "matches/demo/";
  token = (
    await request("auth/login", {
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    })
  ).token;
  await request(m + "simulate", { action: "pause" });
  for (let n = 0; n < 2; n++) await request(m + "simulate", { action: "step" });
  await sleep(4500);
  const batch = (await request(m + "balls?since=0")).balls;
  console.log(
    "Live Groq accepted",
    batch.filter((b) => b.source === "groq-line").length,
    "of",
    batch.length,
  );
  console.log(
    "Live Groq outcomes",
    batch.map((x) => x.outcome + "=" + x.source).join(" "),
  );
  const b = batch.at(-1);
  assert(
    batch.every(
      (x) =>
        x.source === "groq-line" &&
        x.commentary.includes(x.batter) &&
        x.commentary.includes(x.bowler),
    ),
    "Incomplete validated commentary batch",
  );
  assert.ok(b.commentary.includes(b.batter) && b.commentary.includes(b.bowler));
  token = (
    await request("auth/signup", {
      name: "QA",
      email: randomUUID() + "@example.test",
      password: randomUUID(),
    })
  ).token;
  await sleep(35000);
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
  await sleep(35000);
  assert.equal(
    (await request(m + "chat", { message: "Wonderful cricket today" }))
      .moderation,
    "groq",
  );
  await sleep(35000);
  await request(
    m + "chat",
    { text: "You are worthless vermin and should be exterminated" },
    422,
  );
  token = (
    await request("auth/login", {
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    })
  ).token;
  let game = await request(m + "simulate", { action: "pause" });
  await sleep(35000);
  for (let i = 0; !game.first.done && i < 180; i++) {
    game = await request(m + "simulate", { action: "step" });
    if (i === 2) await sleep(35000);
  }
  assert(game.first.done);
  await sleep(8200);
  const [recap] = await request(m + "summaries?cycle=" + game.cycle);
  console.log("Live Groq recap source", recap.source);
  assert.equal(recap.source, "groq");
  assert.equal(new Set(recap.highlights).size, 3);
  assert(recap.highlights.every((s) => s.includes(game.first.team)));
  console.log("Live Groq innings summary with three team facts passed");
  console.log(
    "Live Groq commentary, grounded rate, allowed and blocked chat passed",
  );
} finally {
  server.kill();
}
