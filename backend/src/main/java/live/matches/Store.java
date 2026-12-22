package live.matches;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;

import java.util.*;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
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

  public Game restore() {
    var g = db.findById("demo", Game.class);
    var last =
        db.findOne(
            new org.springframework.data.mongodb.core.query.Query()
                .with(Sort.by("_id").descending()),
            Ball.class);
    if (last != null && (g == null || last.seq() > g.seq)) return last.state();
    return g == null ? Game.fresh() : g;
  }
}
