package live.matches;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;

import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.ReplaceOptions;
import org.springframework.stereotype.Component;

@Component
public class Store {
  public final MongoTemplate db;

  private final com.fasterxml.jackson.databind.ObjectMapper mapper;
  private final boolean compact;

  public Store(MongoTemplate db) {
    this(db, null, false);
  }

  @org.springframework.beans.factory.annotation.Autowired
  public Store(
      MongoTemplate db,
      com.fasterxml.jackson.databind.ObjectMapper mapper,
      @org.springframework.beans.factory.annotation.Value("${KB_COMPACT_WRITES:false}")
          boolean compact) {
    this.db = db;
    this.mapper = mapper;
    this.compact = compact;
  }

  public void append(Ball b) {
    if (compact) {
      // Check the actual wire contract before choosing the smaller representation.
      // Legacy toss-less matches and future schema changes must remain lossless.
      var row = PackedBall.encode(b);
      if (mapper.valueToTree(b).equals(mapper.valueToTree(PackedBall.decode(row)))) {
        db.insert(row, "balls");
        return;
      }
    }
    db.insert(b);
  }

  private Ball read(org.bson.Document d) {
    if (d == null) return null;
    return d.containsKey("v1") ? PackedBall.decode(d) : db.getConverter().read(Ball.class, d);
  }

  public Ball findBall(org.springframework.data.mongodb.core.query.Query q) {
    return mapper == null
        ? db.findOne(q, Ball.class)
        : read(db.findOne(q, org.bson.Document.class, "balls"));
  }

  public List<Ball> page(long since, long end) {
    var q = query(where("_id").gt(since).lte(end)).with(Sort.by("_id")).limit(100);
    if (mapper == null) return db.find(q, Ball.class);
    return db.find(q, org.bson.Document.class, "balls").stream().map(this::read).toList();
  }

  // A ball and its post-delivery score are one atomic document. The matches
  // document is a checkpoint and also stores pause/resume between deliveries.
  public Game restore() {
    var saved = db.findById("demo", Game.class);
    var last = findBall(query(where("_id").gte(1L)).with(Sort.by("_id").descending()).limit(1));
    if (last == null && saved == null) {
      // Persist the first toss once so restoring an empty match never redraws it.
      var initial = Game.fresh();
      try {
        db.insert(initial);
        return initial;
      } catch (DuplicateKeyException raced) {
        return Objects.requireNonNull(db.findById("demo", Game.class));
      }
    }
    if (last == null || (saved != null && saved.seq > last.seq())) return saved;

    var state = last.state();
    if (state == null) {
      if (saved != null && saved.seq == last.seq()) return saved;
      throw new IllegalStateException("Missing score for persisted ball " + last.seq());
    }
    // The numeric Mongo _id, not an embedded or stale counter, owns the sequence.
    state.seq = last.seq();
    if (saved != null && saved.seq == last.seq()) state.paused = saved.paused;
    else checkpoint(state);
    return state;
  }

  public void checkpoint(Game state) {
    // A delayed checkpoint must not roll back a newer simulator during a deploy.
    var filter =
        query(
            where("_id")
                .is(state.id)
                .orOperator(where("seq").lte(state.seq), where("seq").is(null)));
    try {
      db.replace(filter, state, ReplaceOptions.replaceOptions().upsert(), "matches");
    } catch (DuplicateKeyException conflict) {
      var newer = db.findById(state.id, Game.class);
      if (newer == null || newer.seq <= state.seq) throw conflict;
    }
  }
}
