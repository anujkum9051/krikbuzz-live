package live.matches;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mongodb.client.MongoClients;
import live.simulation.Cricket;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.data.mongodb.core.MongoTemplate;

class PackedBallTest {
  final ObjectMapper json = new ObjectMapper();

  @Test
  void everySnapshot() {
    for (int n = 0; n < 12; n++) {
      var g = Game.fresh();
      g.paused = n % 2 == 0;
      g.previousResult = "Delhi Falcons won by 7 wickets";
      g.cycle = 12;
      for (int i = 0; g.result.isEmpty(); i++) {
        if (g.first.done) g.innings = 2;
        var b =
            Cricket.play(
                g,
                n == 0
                    ? "W"
                    : i < 10
                        ? new String[] {"Nb", "W", "Wd", "1", "2", "3", "4", "6", "0", "W"}[i]
                        : Cricket.draw());
        assertEquals(
            json.valueToTree(b), json.valueToTree(PackedBall.decode(PackedBall.encode(b))));
      }
    }
  }

  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void mixedReplayAndLostCheckpoint() {
    try (var c =
        MongoClients.create("mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var db =
          new MongoTemplate(c, "packed_" + java.util.UUID.randomUUID().toString().replace("-", ""));
      var old = new Store(db, json, false);
      var store = new Store(db, json, true);
      var g = old.restore();
      g.previousResult = "Mumbai Tide won by 114 runs";
      var first = Cricket.play(g, "Wd");
      old.append(first);
      var expected = json.valueToTree(first);
      for (int i = 0; i < 500; i++) {
        if (!g.result.isEmpty()) {
          var next = Game.fresh();
          next.cycle = g.cycle + 1;
          next.seq = g.seq;
          next.previousResult = g.result;
          g = next;
        }
        if (g.first.done) g.innings = 2;
        store.append(Cricket.play(g, Cricket.draw()));
      }
      var rows = db.getCollection("balls");
      assertEquals(500, rows.countDocuments(new Document("v1", new Document("$exists", true))));
      var sizes =
          rows.aggregate(
                  java.util.List.of(
                      Document.parse("{$match:{v1:{$exists:true}}}"),
                      Document.parse("{$group:{_id:null,mean:{$avg:{$bsonSize:'$$ROOT'}}}}")))
              .first();
      System.out.println("Packed mean BSON bytes " + sizes.get("mean"));
      assertTrue(sizes.getDouble("mean") < 250);
      assertEquals(expected, json.valueToTree(store.page(0, 501).getFirst()));
      assertEquals(json.valueToTree(g), json.valueToTree(old.restore()));
      db.updateFirst(
          org.springframework.data.mongodb.core.query.Query.query(
              org.springframework.data.mongodb.core.query.Criteria.where("_id")
                  .is(501L)
                  .and("source")
                  .is("fallback")),
          new org.springframework.data.mongodb.core.query.Update()
              .set("commentary", "verified")
              .set("source", "groq-line"),
          Ball.class);
      assertEquals("verified", old.page(500, 501).getFirst().commentary());
      assertEquals(
          501,
          store
              .findBall(
                  new org.springframework.data.mongodb.core.query.Query()
                      .with(org.springframework.data.domain.Sort.by("_id").descending()))
              .seq());
    }
  }
}
