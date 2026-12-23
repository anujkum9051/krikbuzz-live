package live.simulation;

import com.fasterxml.jackson.databind.ObjectMapper;
import live.matches.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Scheduled;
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

  @Scheduled(fixedDelayString = "${TICK_MS:2500}", initialDelayString = "${FIRST_TICK_MS:2500}")
  public synchronized void tick() {
    if (!game.paused) step();
  }

  public synchronized Game control(String action) {
    if (action.equals("step")) step();
    else if (action.equals("pause") || action.equals("resume")) {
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
      store.checkpoint(next);
    } finally {
      // The insert is the commit point. A checkpoint outage cannot undo it.
      bus.publishEvent(b);
    }
  }
}
