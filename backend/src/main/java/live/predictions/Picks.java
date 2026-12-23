package live.predictions;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;
import static org.springframework.http.HttpStatus.*;

import java.util.*;
import live.matches.*;
import live.realtime.Hub;
import live.simulation.*;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches/demo")
public class Picks {
  @Document("predictions")
  @org.springframework.data.mongodb.core.index.CompoundIndexes({
    @org.springframework.data.mongodb.core.index.CompoundIndex(
        def = "{'cycle':1,'innings':1,'over':1,'user':1}",
        unique = true),
    @org.springframework.data.mongodb.core.index.CompoundIndex(
        def = "{'user':1,'cycle':-1,'innings':-1,'over':-1}",
        name = "fan_history")
  })
  public record Pick(
      String id,
      long cycle,
      int innings,
      int over,
      String user,
      String name,
      String bucket,
      Integer points,
      Integer runs,
      Boolean voided) {}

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
    var target = g.predictionWindow();
    return target == null ? 0 : target.over();
  }

  record History(long seq, Game.Window window, List<Pick> predictions) {}

  @GetMapping("/predictions")
  ResponseEntity<History> history(@AuthenticationPrincipal Jwt jwt) {
    var picks =
        store.db.find(
            query(where("user").is(jwt.getSubject()))
                .with(Sort.by(Sort.Direction.DESC, "cycle", "innings", "over"))
                .limit(40),
            Pick.class);
    var g = engine.game;
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(new History(g.seq, g.predictionWindow(), picks));
  }

  @PostMapping("/predictions")
  Pick predict(@RequestBody Bet b, @AuthenticationPrincipal Jwt jwt) {
    synchronized (engine) {
      engine.synchronizeHead();
      Game g = engine.game;
      if (!new Game.Window(b.cycle, b.innings, b.over).equals(g.predictionWindow()))
        throw new ResponseStatusException(CONFLICT);
      if (!Arrays.asList("0-5", "6-10", "11+").contains(b.bucket))
        throw new ResponseStatusException(BAD_REQUEST);
      var saved =
          store.db.insert(
              new Pick(
                  null,
                  b.cycle,
                  b.innings,
                  b.over,
                  jwt.getSubject(),
                  jwt.getClaimAsString("name"),
                  b.bucket,
                  null,
                  null,
                  null));
      // Invalidate only. Never send the private pick over the public socket.
      hub.send(Map.of("type", "predictionChanged", "user", jwt.getSubject()));
      return saved;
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
            Update.update("points", bucket.equals(winner) ? 10 : 0).set("runs", f.overRuns),
            Pick.class);
      if (f.done) {
        store.db.updateMulti(
            query(
                where("cycle")
                    .is(b.cycle())
                    .and("innings")
                    .is(b.innings())
                    .and("over")
                    .gt(b.over())
                    .and("points")
                    .is(null)),
            Update.update("points", 0).set("voided", true),
            Pick.class);
      }
      hub.send(Map.of("type", "leaderboard", "rows", leaders(), "seq", b.seq()));
    }
  }

  @EventListener({
    org.springframework.boot.context.event.ApplicationReadyEvent.class,
    Engine.Recovered.class
  })
  public void recover() {
    var seen = new HashSet<Game.Window>();
    for (var p : store.db.find(query(where("points").is(null)), Pick.class)) {
      if (!seen.add(new Game.Window(p.cycle, p.innings, p.over))) continue;
      var last =
          store.db.findOne(
              query(where("cycle").is(p.cycle).and("innings").is(p.innings).and("over").lte(p.over))
                  .with(Sort.by(Sort.Direction.DESC, "over", "_id")),
              Ball.class);
      if (last != null && (last.over() == p.over || last.state().current().done)) settle(last);
    }
  }

  @GetMapping("/leaderboard")
  public List<org.bson.Document> leaders() {
    return store
        .db
        .getCollection("predictions")
        .aggregate(
            List.of(
                org.bson.Document.parse("{$match:{points:{$ne:null},voided:{$ne:true}}}"),
                org.bson.Document.parse(
                    "{$group:{_id:'$user',name:{$first:'$name'},points:{$sum:'$points'}}}"),
                org.bson.Document.parse("{$sort:{points:-1,_id:1}}"),
                org.bson.Document.parse("{$limit:50}")))
        .into(new ArrayList<>());
  }
}
