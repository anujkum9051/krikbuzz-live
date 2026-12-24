// The replay cursor tracks accepted messages, independently of the visible score.
// A single timer drains contiguous deliveries, never a whole batch in one render.
export function deliveryStream(start, display, pending, clock = globalThis) {
  let cursor = start,
    visible = start,
    last = -Infinity,
    timer;
  const queue = new Map();
  function schedule() {
    if (!queue.size || timer != null) return;
    const spacing = 200;
    const delay = Math.max(0, last + spacing - clock.performance.now());
    function drain() {
      timer = null;
      const ball = queue.get(++visible);
      queue.delete(visible);
      last = clock.performance.now();
      display(ball);
      pending(queue.size > 0);
      schedule();
    }
    if (delay === 0) return drain();
    pending(true);
    timer = clock.setTimeout(drain, delay);
  }
  return {
    get cursor() {
      return cursor;
    },
    get visible() {
      return visible;
    },
    push(ball, replay = false) {
      if (
        !Number.isSafeInteger(ball.seq) ||
        ball.seq !== ball.state?.seq ||
        ball.cycle !== ball.state.cycle ||
        ball.innings !== ball.state.innings
      )
        return false;
      if (ball.seq <= cursor) return true;
      if (ball.seq !== cursor + 1) return false;
      queue.set(ball.seq, ball);
      cursor = ball.seq;
      if (replay) {
        clock.clearTimeout(timer);
        timer = null;
        while (visible < cursor) {
          display(queue.get(++visible));
          queue.delete(visible);
        }
        pending(false);
        return true;
      }
      if (queue.size === 4) {
        clock.clearTimeout(timer);
        timer = null;
      }
      schedule();
      return true;
    },
    patch(event) {
      const ball = queue.get(event.seq);
      if (!ball) return false;
      queue.set(event.seq, {
        ...ball,
        commentary: event.commentary,
        source: event.source,
      });
      return true;
    },
    stop() {
      clock.clearTimeout(timer);
      queue.clear();
    },
  };
}

export function advance(previous, ball) {
  if (previous.game.seq + 1 !== ball.seq) return previous;
  return {
    game: ball.state,
    balls: [
      ball,
      ...previous.balls.filter((x) => x.cycle === ball.cycle),
    ].slice(0, 60),
  };
}
