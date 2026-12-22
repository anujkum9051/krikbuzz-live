import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const base = process.env.TEST_URL || "http://localhost:8080";
const demo = "/matches/demo";
let token;
async function request(url, body) {
  const r = await fetch(base + "/api" + url, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200);
  return r.json();
}
token = (
  await request("/auth/login", {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
).token;
const run = (action) => request(demo + "/simulate", { action });
let g = await run("pause");
try {
  const cycle = g.cycle;
  let prev = g.seq;
  for (let i = 0; i < 400 && g.cycle === cycle; i++) {
    g = await run("step");
    assert.equal(g.seq, ++prev);
    assert(g.first.legal <= 120 && g.second.legal <= 120);
    if (g.innings === 2) assert.equal(g.target, g.first.runs + 1);
    if (g.result) console.log(g.result);
  }
  assert.equal(g.cycle, cycle + 1);
  await wait(3500);
  const recaps = await request(demo + "/summaries?cycle=" + cycle);
  assert.equal(recaps.length, 2);
  for (const r of recaps) assert.equal(r.highlights.length, 3);
  console.log("Cycle transition and two summaries OK", g.seq);
} finally {
  await run("resume");
}
