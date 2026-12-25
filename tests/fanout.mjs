// Public read-only probe. Requires Node 22+. Map a monotonic client clock
// to the server timestamp, with explicit bounds for asymmetric network delay.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const url = process.env.TEST_URL || "http://127.0.0.1:18085";
const api = async (path) => {
  let t = Date.now();
  const r = await fetch(url + "/api/" + path, {
    signal: AbortSignal.timeout(90000),
  });
  assert.equal(r.status, 200);
  const data = await r.json();
  console.log(path, Date.now() - t, "ms");
  return data;
};
const sockets = [];
const nowMs = () => Math.round(performance.timeOrigin + performance.now());
let lower = -Infinity,
  upper = Infinity;
async function calibrate() {
  for (let i = 0; i < 5; i++) {
    const t = nowMs();
    const r = await fetch(url + "/api/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const stop = nowMs();
    assert(
      r.ok && r.headers.has("x-kb-time"),
      "Server time header unavailable",
    );
    const server = Number(r.headers.get("x-kb-time"));
    await r.text();
    lower = Math.max(lower, server - stop - 1);
    upper = Math.min(upper, server - t + 1);
  }
  assert(lower <= upper, "Server clock shifted during measurement");
}
const stats = (arr) => {
  const a = [...arr].sort((x, y) => x - y);
  return {
    n: a.length,
    min: a[0],
    mean: Math.round((a.reduce((s, n) => s + n, 0) / a.length) * 10) / 10,
    p95: a[Math.ceil(a.length * 0.95) - 1],
    max: a.at(-1),
  };
};
let errors = 0;
function client(since) {
  const ws = new WebSocket(
    url.replace(/^http/, "ws") + "/ws?matchId=demo&since=" + since,
  );
  const c = { ws, start: Date.now(), rows: [] };
  sockets.push(c);
  ws.onopen = () => {
    c.open = Date.now();
  };
  ws.onerror = () => errors++;
  ws.onmessage = ({ data }) => {
    const now = nowMs(),
      b = JSON.parse(data);
    if (b.type === "ball")
      c.rows.push({ seq: b.seq, t: b.timestamp, delay: now - b.timestamp });
  };
  return c;
}
async function until(ok, ms = 30000) {
  let t = Date.now();
  while (!ok()) {
    if (Date.now() - t > ms)
      throw Error(
        "Timeout " + sockets.filter((c) => c.open).length + " connected",
      );
    await sleep(50);
  }
}
try {
  const health = await api("health");
  assert.equal(health.status, "ok");
  await calibrate();
  const g = (await api("matches")).matches[0];
  assert.equal(g.id, "demo");
  for (let i = 0; i < 50; i++) {
    client(g.seq);
    await sleep(40);
  }
  const group = sockets.slice();
  await until(() => group.every((c) => c.ws.readyState === 1));
  const baseline = (await api("matches")).matches[0].seq;
  const duration = Number(process.env.SOAK_SECONDS || 0);
  const start = performance.now();
  const samples = [];
  const measure = async () => {
    lower = -Infinity;
    upper = Infinity;
    await calibrate();
    samples.push({
      time: nowMs(),
      offset: (lower + upper) / 2,
      error: (upper - lower) / 2,
    });
  };
  await measure();
  while (performance.now() - start < duration * 1000) {
    await sleep(Math.min(60000, duration * 1000 - (performance.now() - start)));
    console.log(
      "elapsed",
      Math.round((performance.now() - start) / 1000),
      "open",
      group.filter((c) => c.ws.readyState === 1).length,
      "head",
      group[0].rows.at(-1)?.seq,
    );
    if (performance.now() - start < duration * 1000) await measure();
  }
  const elapsedMs = Math.round(performance.now() - start);
  const end = duration ? (await api("matches")).matches[0].seq : baseline + 12;
  if (!duration)
    await until(() => group.some((c) => c.rows.at(-1)?.seq >= end), 60000);
  await sleep(1800);
  const rows = group.map((c) =>
    c.rows.filter((b) => b.seq > baseline && b.seq <= end),
  );
  const truth = (
    await api("matches/demo/balls?since=" + baseline)
  ).balls.filter((b) => b.seq <= end);
  const intervals = truth
    .slice(1)
    .map((b, i) => b.timestamp - truth[i].timestamp);
  let missing = 0,
    duplicates = 0,
    unordered = 0;
  for (const list of rows) {
    const ids = new Set(list.map((b) => b.seq));
    missing += truth.filter((b) => !ids.has(b.seq)).length;
    duplicates += list.length - ids.size;
    unordered += list.filter((b, i) => i && b.seq < list[i - 1].seq).length;
  }
  await measure();
  const offset = samples.at(-1).offset;
  const uncertainty = Math.max(...samples.map((x) => x.error));
  const delays = rows.flat().map((b) => {
    const time = b.t + b.delay;
    const nearest = samples.reduce((a, c) =>
      Math.abs(a.time - time) < Math.abs(c.time - time) ? a : c,
    );
    return b.delay + nearest.offset;
  });
  const delay = stats(delays);
  assert(truth.every((b, i) => b.seq === baseline + i + 1));
  const sources = {};
  for (const b of truth) sources[b.source] = (sources[b.source] || 0) + 1;
  const output = {
    elapsedMs,
    samples,
    sources,
    transitions: truth
      .filter(
        (b, i) =>
          i &&
          (b.innings !== truth[i - 1].innings ||
            b.cycle !== truth[i - 1].cycle),
      )
      .map((b) => [b.seq, b.cycle, b.innings]),
    aboveThreeSeconds: intervals.filter((t) => t > 3000),
    aboveOneSecond: delays.filter((t) => t > 1000).length,
    upperAboveOneSecond: delays.filter((t) => t + uncertainty > 1000).length,
    connected: group.filter((c) => c.ws.readyState === 1).length,
    handshakeMs: stats(group.map((c) => c.open - c.start)),
    baseline,
    end,
    deliveries: truth.length,
    intervalMs: stats(intervals),
    clockOffsetMs: offset,
    uncertaintyMs: uncertainty,
    delayMs: delay,
    missing,
    duplicates,
    unordered,
    errors,
  };
  console.log(JSON.stringify(output));
  group.forEach((c) => c.ws.close());
  const back = client(end - 5);
  await until(() => back.rows.length >= 7);
  assert.deepEqual(
    back.rows.slice(0, 7).map((x) => x.seq),
    Array.from({ length: 7 }, (_, i) => end - 4 + i),
  );
  console.log("Replay and live handoff passed");
  assert.equal(output.connected, 50);
  assert.equal(truth.length, end - baseline);
  assert(truth.length >= 12);
  assert.equal(missing + duplicates + unordered + errors, 0);
  assert(delay.min + uncertainty >= 0 && delay.max + uncertainty <= 1000);
  assert(Math.max(...intervals) <= 3000);
} finally {
  sockets.forEach((c) => c.ws.close());
}
