// Run against a local simulator after tests/cycle.mjs has crossed a match boundary.
import assert from "node:assert/strict";
import {
  advance,
  deliveryStream,
} from "../frontend/src/hooks/deliveryStream.js";
import { current, next } from "../frontend/src/utils/score.js";
const url =
  (process.env.TEST_URL || "http://127.0.0.1:18085") +
  "/api/matches/demo/balls?since=";
let now = 0,
  wake,
  view,
  innings = 0,
  cycles = 0;
const clock = {
  performance: { now: () => now },
  setTimeout(fn, delay) {
    assert(!wake);
    wake = { fn, delay };
    return 1;
  },
  clearTimeout() {
    wake = null;
  },
};
const render = (ball) => {
  if (view.game.cycle !== ball.cycle) cycles++;
  else if (view.game.innings !== ball.innings) innings++;
  view = advance(view, ball);
  assert.equal(view.game.seq, ball.seq);
  assert.equal(view.balls[0].seq, ball.seq);
  assert(view.balls.every((x) => x.cycle === ball.cycle));
  assert.equal(view.balls.length, new Set(view.balls.map((x) => x.seq)).size);
  assert.equal(current(view.game).runs, current(ball.state).runs);
  if (current(view.game).done)
    assert.equal(next(view.game), ball.innings === 1 ? 1 : 0);
};
const feed = deliveryStream(0, render, () => {}, clock);
let end;
do {
  const res = await fetch(url + feed.cursor);
  assert(res.ok);
  const { balls, latest } = await res.json();
  end ??= latest;
  assert(balls.length);
  for (const ball of balls) {
    if (ball.seq > end) break;
    view ??= { game: { seq: 0, cycle: ball.cycle, innings: 1 }, balls: [] };
    assert(
      !feed.push({
        ...ball,
        seq: ball.seq + 1,
        state: { ...ball.state, seq: ball.seq + 1 },
      }),
    );
    assert(feed.push(ball));
    assert(feed.push(ball));
    if (ball.seq > 1)
      assert(
        feed.patch({
          seq: ball.seq,
          source: ball.source,
          commentary: ball.commentary,
        }),
      );
  }
} while (feed.cursor < end);
while (wake) {
  const { fn, delay } = wake;
  wake = null;
  assert(delay > 0);
  now += delay;
  fn();
}
assert.equal(feed.visible, end);
assert(cycles > 0 && innings > 0);
console.log(
  "Ordered replay",
  end,
  "balls,",
  innings,
  "innings transitions,",
  cycles,
  "new matches",
);
