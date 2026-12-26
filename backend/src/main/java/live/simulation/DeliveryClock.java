package live.simulation;

import com.mongodb.client.model.UpdateOptions;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import live.matches.Store;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** One MongoDB clock per public match, even during an overlapping deployment. */
@Component
public class DeliveryClock {
  private final Engine engine;
  private final Store store;
  private final long interval;
  private final String owner = UUID.randomUUID().toString();
  private long wake;
  private long renewUntil;
  private static final org.slf4j.Logger log =
      org.slf4j.LoggerFactory.getLogger(DeliveryClock.class);

  public DeliveryClock(Engine engine, Store store, @Value("${TICK_MS:2750}") long interval) {
    this.engine = engine;
    this.store = store;
    if (interval <= 0) throw new IllegalArgumentException("TICK_MS must be positive");
    this.interval = interval;
  }

  // Check locally between deadlines. Unlike fixed-rate catch-up, a slow tick never
  // creates a backlog of scheduled deliveries. No DB calls while the clock sleeps.
  @Scheduled(fixedDelay = 50, initialDelayString = "${FIRST_TICK_MS:2750}")
  public synchronized void pulse() {
    long start = System.nanoTime();
    if (wake != 0 && start - wake < 0) return;
    wake = start + TimeUnit.MILLISECONDS.toNanos(Math.min(350, interval));
    synchronized (engine) {
      long locked = System.nanoTime();
      boolean won = claim();
      long claimed = System.nanoTime();
      if (won) {
        wake = start + TimeUnit.MILLISECONDS.toNanos(interval);
        renewUntil = wake + TimeUnit.MILLISECONDS.toNanos(Math.min(350, interval / 4));
      } else if (renewUntil != 0 && start - renewUntil < 0) {
        // The database calculated the deadline after our previous network hop.
        // Keep trying during our grace period instead of falling back to standby
        // polling after one miss. No need to reread two scores before retrying.
        wake = start + TimeUnit.MILLISECONDS.toNanos(50);
        return;
      }
      engine.synchronizeHead();
      long synced = System.nanoTime();
      if (won) engine.tick();
      long done = System.nanoTime();
      if (done - start > 200_000_000L)
        log.warn(
            "Slow pulse seq={} leader={} lockMs={} claimMs={} restoreMs={} tickMs={}",
            engine.game.seq,
            won,
            (locked - start) / 1000000,
            (claimed - locked) / 1000000,
            (synced - claimed) / 1000000,
            (done - synced) / 1000000);
    }
  }

  boolean claim() {
    // Server time avoids comparing clocks on different hosts. Give the previous
    // writer a short renewal window so a standby normally only tails the log.
    var grace =
        new Document(
            "$cond",
            List.of(
                new Document("$eq", List.of("$owner", owner)), 0L, Math.min(350L, interval / 4)));
    var deadline =
        new Document(
            "$add",
            List.of(new Document("$ifNull", List.of("$next", new java.util.Date(0))), grace));
    var due = new Document("$gte", List.of("$$NOW", deadline));
    var fields =
        new Document("owner", new Document("$cond", List.of(due, owner, "$owner")))
            .append(
                "next",
                new Document(
                    "$cond",
                    List.of(due, new Document("$add", List.of("$$NOW", interval)), "$next")));
    var result =
        store
            .db
            .getCollection("simulation_clock")
            .updateOne(
                new Document("_id", "demo"),
                List.of(new Document("$set", fields)),
                new UpdateOptions().upsert(true));
    return result.getUpsertedId() != null || result.getModifiedCount() == 1;
  }
}
