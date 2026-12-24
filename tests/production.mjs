// Public pages only. No accounts or production mutations.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
});
const url = process.env.UI_URL || "https://krikbuzz-live-sable.vercel.app";
try {
  const p = await browser.newPage(),
    errors = [],
    status = [],
    seq = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status());
    if (r.url().includes("/api/"))
      status.push([r.url().split("/api/")[1], r.status(), Date.now() - start]);
  });
  p.on("websocket", (ws) => {
    console.log("socket started", Date.now() - start);
    ws.on("framereceived", ({ payload }) => {
      let b = JSON.parse(String(payload));
      if (b.type === "ball") seq.push(b.seq);
    });
  });
  const start = Date.now();
  await p.goto(url, { timeout: 90000 });
  console.log("Page ms", Date.now() - start);
  await p.getByText("Connected", { exact: true }).waitFor({ timeout: 120000 });
  console.log("Connected ms", Date.now() - start);
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  for (const width of [320, 375, 390, 412, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 820 });
    for (const name of ["Scorecard", "Commentary"]) {
      await p.getByRole("button", { name, exact: true }).click();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width,
      );
    }
  }
  for (let n = 0; n < 7; n++) {
    const row = await p.evaluate(() => ({
      seq: JSON.parse(localStorage.lastScore).seq,
      w: JSON.parse(localStorage.lastScore).predictionWindow,
      q: document.querySelector("#predict .question")?.textContent,
      sync: !!document.querySelector("#predict [role=status]"),
    }));
    if (!row.sync && row.w) assert(row.q?.includes("over " + row.w.over + "?"));
    if (!row.w) assert(!row.q);
    await p.waitForFunction(
      (s) => JSON.parse(localStorage.lastScore).seq > s,
      row.seq,
      { timeout: 15000 },
    );
  }
  console.log("API completion times", status, "frames", seq, "errors", errors);
  assert.deepEqual(errors, []);
  assert(seq.length >= 7);
  seq.forEach((s, i) => assert.equal(s, seq[0] + i));
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("LAST SCORE", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Scorecard", exact: true }).click();
  await p.getByText("Batter").first().waitFor();
  await p.context().setOffline(false);
  await p.getByText("Connected", { exact: true }).waitFor();
  console.log("Offline and online recovery passed");
} finally {
  await browser.close();
}
