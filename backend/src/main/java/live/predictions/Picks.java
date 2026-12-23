package live.predictions;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;
import static org.springframework.http.HttpStatus.*;

import java.util.*;
import live.matches.*;
import live.realtime.Hub;
import live.simulation.*;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches/demo")
public class Picks {
  @Document("predictions")
  @org.springframework.data.mongodb.core.index.CompoundIndex(
      def = "{'cycle':1,'innings':1,'over':1,'user':1}",
      unique = true)
  public record Pick(
      String id,
      long cycle,
      int innings,
      int over,
      String user,
      String name,
      String bucket,
      Integer points) {}

  public record Bet(long cycle, int innings, int over, String bucket) {}

  final Engine engine;
  final Store store;
  final Hub hub;

  public Picks(Engine e, Store s, Hub h) {
    engine = e;
    store = s;
    hub = h;
  }

  public static int upcoming(Game g) {
    var f = g.current();
    if (f.done) return g.innings == 1 ? 1 : 0;
    return f.legal / 6
        + 1
        + ((f.legal % 6 != 0 || (!f.over.isEmpty() && !Cricket.legal(f.over.getLast()))) ? 1 : 0);
  }

  @PostMapping("/predictions")
  Pick predict(@RequestBody Bet b, @AuthenticationPrincipal Jwt jwt) {
    synchronized (engine) {
      engine.synchronizeHead();
      Game g = engine.game;
      if (b.cycle != g.cycle
          || b.innings != (g.first.done ? 2 : 1)
          || b.over != upcoming(g)
          || b.over < 1
          || b.over > 20) throw new ResponseStatusException(CONFLICT);
      if (!Arrays.asList("0-5", "6-10", "11+").contains(b.bucket))
        throw new ResponseStatusException(BAD_REQUEST);
      return store.db.insert(
          new Pick(
              null,
              b.cycle,
              b.innings,
              b.over,
              jwt.getSubject(),
              jwt.getClaimAsString("name"),
              b.bucket,
              null));
    }
  }

  @EventListener
  public void settle(Ball b) {
    var f = b.state().current();
    if (f.done || f.legal % 6 == 0 && Cricket.legal(b.outcome())) {
      String winner = f.overRuns <= 5 ? "0-5" : f.overRuns <= 10 ? "6-10" : "11+";
      for (String bucket : List.of("0-5", "6-10", "11+"))
        store.db.updateMulti(
            query(
                where("cycle")
                    .is(b.cycle())
                    .and("innings")
                    .is(b.innings())
                    .and("over")
                    .is(b.over())
                    .and("bucket")
                    .is(bucket)
                    .and("points")
                    .is(null)),
            Update.update("points", bucket.equals(winner) ? 10 : 0),
            Pick.class);
      hub.send(Map.of("type", "leaderboard", "rows", leaders(), "seq", b.seq()));
    }
  }

  @EventListener({org.springframework.boot.context.event.ApplicationReadyEvent.class, Engine.Recovered.class})
  public void recover() {
    for (var p : store.db.find(query(where("points").is(null)), Pick.class)) {
      var last =
          store.db.findOne(
              query(where("cycle").is(p.cycle).and("innings").is(p.innings).and("over").is(p.over))
                  .with(org.springframework.data.domain.Sort.by("_id").descending()),
              Ball.class);
      if (last != null) settle(last);
    }
  }

  @GetMapping("/leaderboard")
  public List<org.bson.Document> leaders() {
    return store
        .db
        .getCollection("predictions")
        .aggregate(
            List.of(
                org.bson.Document.parse(
                    "{$group:{_id:'$user',name:{$first:'$name'},points:{$sum:'$points'}}}"),
                org.bson.Document.parse("{$sort:{points:-1,_id:1}}"),
                org.bson.Document.parse("{$limit:50}")))
        .into(new ArrayList<>());
  }
}
