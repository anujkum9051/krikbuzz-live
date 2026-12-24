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

  public Store(MongoTemplate db) {
    this.db = db;
  }

  public List<Ball> page(long since, long end) {
    return db.find(
        query(where("_id").gt(since).lte(end)).with(Sort.by("_id")).limit(100), Ball.class);
  }

  // A ball and its post-delivery score are one atomic document. The matches
  // document is a checkpoint and also stores pause/resume between deliveries.
  public Game restore() {
    var saved = db.findById("demo", Game.class);
    var last =
        db.findOne(
            query(where("_id").gte(1L)).with(Sort.by("_id").descending()).limit(1), Ball.class);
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
