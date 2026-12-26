package live.ai;

import com.mongodb.client.MongoCollection;
import java.util.*;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

@Component
public class Budget {
  private final int rpm, rpd;
  private final ArrayDeque<Long> day = new ArrayDeque<>(),
      minute = new ArrayDeque<>(),
      automatic = new ArrayDeque<>();
  private long retry;
  private final ArrayDeque<Long> commentary = new ArrayDeque<>();

  private MongoCollection<Document> ledger;
  private static final String KEY = "groq-v1";

  @org.springframework.beans.factory.annotation.Autowired
  public Budget(
      @Value("${GROQ_RPM:10}") int rpm, @Value("${GROQ_RPD:100}") int rpd, MongoTemplate db) {
    this(rpm, rpd);
    ledger = db.getCollection("ai_quota");
  }

  // Only AI workers call this. Store counters, never user input, outputs or credentials.
  // A failed reservation cannot send a request. Concurrent instances retry the CAS.
  synchronized boolean takeFor(long now, String task) {
    if (ledger == null) return reserve(now, task);
    if (now < retry) return false;
    // Once the local view is exhausted, avoid a database read on each delivery.
    if (task.startsWith("Compose")
        && commentary.size() >= Math.max(1, rpd / 3)
        && commentary.getFirst() > now - 86400000) return false;
    for (int i = 0; i < 4; i++) {
      var doc = ledger.find(new Document("_id", KEY)).first();
      if (doc == null) {
        try {
          ledger.insertOne(new Document("_id", KEY).append("rev", 0L));
        } catch (com.mongodb.MongoWriteException race) {
          if (race.getCode() != 11000) throw race;
        }
        continue;
      }
      load(day, doc, "day");
      load(automatic, doc, "automatic");
      load(commentary, doc, "commentary");
      minute.clear();
      for (long stamp : day) if (stamp > now - 60000) minute.add(stamp);
      retry = Math.max(retry, doc.get("retry", 0L));
      if (!reserve(now, task)) return false;
      var set =
          new Document("day", List.copyOf(day))
              .append("automatic", List.copyOf(automatic))
              .append("commentary", List.copyOf(commentary));
      var result =
          ledger.updateOne(
              new Document("_id", KEY).append("rev", doc.getLong("rev")),
              new Document("$set", set).append("$inc", new Document("rev", 1L)));
      if (result.getModifiedCount() == 1) return true;
    }
    commentary.clear();
    return false;
  }

  private void load(ArrayDeque<Long> target, Document doc, String key) {
    target.clear();
    target.addAll(doc.getList(key, Long.class, List.of()));
  }

  // Leave part of the background allowance for innings highlights.
  private boolean reserve(long now, String task) {
    if (!task.startsWith("Compose")) return take(now, task.startsWith("Build an innings"));
    expire(commentary, now - 86400000);
    if (commentary.size() >= Math.max(1, rpd / 3)
        || commentary.stream().filter(t -> t > now - 60000).count() >= Math.max(1, rpm / 3))
      return false;
    if (!take(now, true)) return false;
    commentary.add(now);
    return true;
  }

  public Budget(@Value("${GROQ_RPM:10}") int rpm, @Value("${GROQ_RPD:100}") int rpd) {
    this.rpm = rpm;
    this.rpd = rpd;
  }

  synchronized boolean take(long now, boolean background) {
    if (now < retry) return false;
    expire(day, now - 86400000);
    expire(minute, now - 60000);
    expire(automatic, now - 86400000);
    if (day.size() >= rpd
        || minute.size() >= rpm
        || background
            && (automatic.size() >= Math.max(1, rpd / 2)
                || automatic.stream().filter(t -> t > now - 60000).count() >= Math.max(1, rpm / 2)))
      return false;
    day.add(now);
    minute.add(now);
    if (background) automatic.add(now);
    return true;
  }

  private void expire(ArrayDeque<Long> q, long limit) {
    while (!q.isEmpty() && q.peek() <= limit) q.remove();
  }

  synchronized void throttle(long now, String seconds) {
    long delay = 60;
    try {
      delay = Math.min(86400, Math.max(1, Long.parseLong(seconds)));
    } catch (NumberFormatException ignored) {
    }
    retry = Math.max(retry, now + delay * 1000);
    if (ledger != null)
      ledger.updateOne(
          new Document("_id", KEY),
          new Document("$max", new Document("retry", retry))
              .append("$inc", new Document("rev", 1L)));
  }
}
