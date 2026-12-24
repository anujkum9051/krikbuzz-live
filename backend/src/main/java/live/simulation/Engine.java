package live.simulation;

import com.fasterxml.jackson.databind.ObjectMapper;
import live.matches.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

@Component
public class Engine {
  public volatile Game game;
  final Store store;
  final ObjectMapper mapper;
  final ApplicationEventPublisher bus;

  public record Recovered(long after, long through) {}

  public Engine(Store store, ObjectMapper mapper, ApplicationEventPublisher bus) {
    this.store = store;
    this.mapper = mapper;
    this.bus = bus;
    game = store.restore();
  }

  Game copy() {
    return mapper.convertValue(game, Game.class);
  }

  public synchronized void synchronizeHead() {
    var latest = store.restore();
    if (latest.seq < game.seq) return;
    long previous = game.seq;
    boolean changed = game.paused != latest.paused;
    game = latest;
    if (previous < latest.seq) bus.publishEvent(new Recovered(previous, latest.seq));
    if (changed) bus.publishEvent(latest);
  }

  public synchronized void tick() {
    if (!game.paused) step();
  }

  public synchronized Game control(String action) {
    if (action.equals("step")) {
      if (!game.paused)
        throw new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.CONFLICT, "Pause before stepping");
      step();
    } else if (action.equals("pause") || action.equals("resume")) {
      var next = copy();
      next.paused = action.equals("pause");
      store.checkpoint(next);
      game = next;
      bus.publishEvent(next);
    } else
      throw new org.springframework.web.server.ResponseStatusException(
          org.springframework.http.HttpStatus.BAD_REQUEST);
    return game;
  }

  void step() {
    var next = copy();
    if (!next.result.isEmpty()) {
      next = Game.fresh();
      next.cycle = game.cycle + 1;
      next.previousResult = game.result;
      next.seq = game.seq;
      next.paused = game.paused;
    } else if (next.first.done) next.innings = 2;
    Ball b = Cricket.play(next, Cricket.draw());
    try {
      store.db.insert(b);
    } catch (DataAccessException failure) {
      // A competing writer may have won _id, or the insert acknowledgement
      // may have been lost. Never retry a random outcome under a different ID.
      long previous = game.seq;
      var committed = store.restore();
      if (committed.seq <= previous) throw failure;
      game = committed;
      bus.publishEvent(new Recovered(previous, committed.seq));
      return;
    }
    game = next;
    try {
      // An acknowledged immutable ball includes the full score. Do not wait on
      // a redundant checkpoint round trip before notifying the socket queues.
      bus.publishEvent(b);
    } finally {
      store.checkpoint(next);
    }
  }
}
