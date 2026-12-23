// Local staging only. Delay, duplicate and drop real frames without fabricating scores.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { current, next, overs } from "../frontend/src/utils/score.js";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const errors = [],
    frames = new Map(),
    sockets = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let count = 0,
    held = null;
  await page.routeWebSocket(/\/ws\?matchId=demo/, (socket) => {
    const server = socket.connectToServer();
    sockets.push(socket.url());
    server.onMessage((raw) => {
      const ball = JSON.parse(String(raw));
      if (ball.type !== "ball") return socket.send(raw);
      frames.set(ball.seq, ball);
      count++;
      if (count === 2) {
        held = raw;
        return;
      }
      if (count === 3) {
        socket.send(held);
        socket.send(held);
      }
      if (count === 6) return; // force a gap, then replay from the accepted cursor
      socket.send(raw);
    });
  });
  await page.goto(process.env.UI_URL || "http://localhost:5196");
  await page.getByText("Connected", { exact: true }).waitFor();
  let previous = await page.evaluate(
    () => JSON.parse(localStorage.lastScore).seq,
  );
  const initial = previous;
  const at = [];
  while (previous < initial + 15) {
    await page.waitForFunction(
      (n) => JSON.parse(localStorage.lastScore).seq > n,
      previous,
      { timeout: 16000 },
    );
    const row = await page.evaluate(() => {
      const game = JSON.parse(localStorage.lastScore);
      const team = document.querySelectorAll(".teams .team")[game.innings - 1];
      const text = (s) => document.querySelector(s)?.textContent;
      return {
        game,
        score: team.querySelector("strong").textContent,
        overs: team.querySelector("small").textContent,
        label: text("article .label"),
        comment: text("article .call p"),
        prediction: text("#predict .question"),
        syncing: text("#predict [role=status]"),
        batters: [
          ...document.querySelectorAll(".figures table:first-child tbody tr"),
        ].map((r) => [
          r.cells[0].textContent.replace(" *", ""),
          +r.cells[1].textContent,
          +r.cells[2].textContent,
        ]),
      };
    });
    at.push(Date.now());
    const { game } = row,
      f = current(game);
    assert.equal(game.seq, ++previous);
    const recorded = frames.get(previous);
    assert.deepEqual(game, recorded.state);
    assert.equal(row.score, f.runs + "/" + f.wickets);
    assert.equal(row.overs, "(" + overs(f.legal) + " ov)");
    assert(row.label.startsWith(recorded.label));
    assert(
      row.comment.includes(recorded.batter) &&
        row.comment.includes(recorded.bowler),
    );
    if (!f.done)
      assert.deepEqual(
        row.batters,
        [f.striker, f.partner].map((i) => [
          f.players[i].name,
          f.players[i].runs,
          f.players[i].balls,
        ]),
      );
    if (row.syncing) assert.equal(row.prediction, undefined);
    else if (next(game) > 0 && next(game) <= 20)
      assert(row.prediction.includes("over " + next(game) + "?"));
  }
  const delays = at.slice(1).map((v, i) => v - at[i]);
  assert.equal(sockets.length, 2);
  assert.equal(+new URL(sockets[1]).searchParams.get("since"), initial + 5);
  assert.deepEqual(errors, []);
  console.log(
    "Rendered consecutive scores",
    initial + 1,
    previous,
    "connections",
    sockets.length,
    "render deltas ms",
    delays,
  );
  assert(Math.min(...delays) > 150);
} finally {
  await browser.close();
}
