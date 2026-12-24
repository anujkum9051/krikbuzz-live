package live.predictions;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mongodb.client.MongoClients;
import java.util.UUID;
import live.matches.*;
import live.realtime.Hub;
import live.simulation.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

class PredictionTest {
  @Test
  void scores() {
    var buckets = java.util.List.of("0-5", "6-10", "11+");
    for (int i = 0; i < 3; i++)
      for (int j = 0; j < 3; j++)
        assertEquals(
            i == j ? 10 : Math.abs(i - j) == 1 ? 3 : 0,
            Picks.award(buckets.get(i), buckets.get(j)));
  }

  @Test
  void everyDeliveryLocksEvenBeforeFirstLegalBall() {
    var g = Game.fresh();
    for (int over = 1; over <= 20; over++) {
      assertEquals(new Game.Window(1, 1, over), g.predictionWindow());
      for (String code : new String[] {"Wd", "Nb", "Wd", "0", "0", "0", "0", "0"}) {
        Cricket.play(g, code);
        assertEquals(over == 20 ? null : new Game.Window(1, 1, over + 1), g.predictionWindow());
      }
      Cricket.play(g, "0");
    }
    assertEquals(new Game.Window(1, 2, 1), g.predictionWindow());
    g.innings = 2;
    Cricket.play(g, "Nb");
    assertEquals(new Game.Window(1, 2, 2), g.predictionWindow());
    g.target = g.second.runs + 1;
    Cricket.play(g, "Wd");
    assertNull(g.predictionWindow());
  }

  @Test
  void serializesDerivedWindowInReplay() throws Exception {
    var json = new ObjectMapper();
    var g = Game.fresh();
    var b = Cricket.play(g, "Wd");
    assertEquals(2, json.valueToTree(b).at("/state/predictionWindow/over").asInt());
    assertEquals(g.predictionWindow(), json.convertValue(g, Game.class).predictionWindow());
  }

  static Jwt fan(String id) {
    return Jwt.withTokenValue("test").header("alg", "test").subject(id).claim("name", id).build();
  }

  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void pendingIsolationSettlementRecoveryAndNewCycle() {
    try (var client =
        MongoClients.create("mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var db = new MongoTemplate(client, "picks_" + UUID.randomUUID().toString().replace("-", ""));
      db.indexOps(Picks.Pick.class)
          .ensureIndex(
              new org.springframework.data.mongodb.core.index.Index()
                  .on("cycle", org.springframework.data.domain.Sort.Direction.ASC)
                  .on("innings", org.springframework.data.domain.Sort.Direction.ASC)
                  .on("over", org.springframework.data.domain.Sort.Direction.ASC)
                  .on("user", org.springframework.data.domain.Sort.Direction.ASC)
                  .unique());
      var store = new Store(db);
      var engine = new Engine(store, new ObjectMapper(), mock(ApplicationEventPublisher.class));
      var picks = new Picks(engine, store, mock(Hub.class));
      var a = fan("fanA");
      var b = fan("fanB");
      var first = new Picks.Bet(1, 1, 1, "6-10");
      var second = new Picks.Bet(1, 1, 2, "0-5");
      assertThrows(ResponseStatusException.class, () -> picks.predict(second, a));
      picks.predict(first, a);
      picks.predict(new Picks.Bet(1, 1, 1, "0-5"), b);
      assertThrows(DuplicateKeyException.class, () -> picks.predict(first, a));
      var g = Game.fresh();
      db.insert(Cricket.play(g, "Wd"));
      assertThrows(ResponseStatusException.class, () -> picks.predict(first, fan("late")));
      picks.predict(second, a);
      assertEquals(2, picks.history(a).getBody().predictions().size());
      assertEquals(1, picks.history(b).getBody().predictions().size());
      for (String code : new String[] {"Nb", "4", "0", "0", "0", "0", "0"}) {
        var ball = Cricket.play(g, code);
        db.insert(ball);
        picks.settle(ball);
      }
      picks.recover();
      var history = picks.history(a).getBody().predictions();
      assertNull(history.get(0).points());
      assertEquals(10, history.get(1).points());
      assertEquals(6, history.get(1).runs());
      assertEquals(3, picks.history(b).getBody().predictions().getFirst().points());
      g.first.wickets = 9;
      db.insert(Cricket.play(g, "1"));
      picks.predict(new Picks.Bet(1, 1, 3, "0-5"), a);
      db.insert(Cricket.play(g, "W")); // stopped after insert, before settlement
      picks.recover();
      picks.recover();
      history = picks.history(a).getBody().predictions();
      assertTrue(history.getFirst().voided());
      assertEquals(0, history.getFirst().points());
      assertEquals(1, history.get(1).runs());
      assertEquals(10, history.get(1).points());
      assertEquals(20, picks.leaders().getFirst().getInteger("points"));
      picks.predict(new Picks.Bet(1, 2, 1, "0-5"), a);
      g.innings = 2;
      g.target = 1;
      var win = Cricket.play(g, "Nb");
      db.insert(win);
      picks.settle(win);
      picks.settle(win);
      assertEquals(30, picks.leaders().getFirst().getInteger("points"));
      assertThrows(ResponseStatusException.class, () -> picks.predict(first, a));
      var fresh = Game.fresh();
      fresh.cycle = 2;
      fresh.seq = g.seq;
      db.insert(Cricket.play(fresh, "Nb"));
      assertThrows(ResponseStatusException.class, () -> picks.predict(second, a));
      assertThrows(
          ResponseStatusException.class, () -> picks.predict(new Picks.Bet(2, 1, 1, "0-5"), b));
      picks.predict(new Picks.Bet(2, 1, 2, "11+"), a);
      for (String code :
          new String[] {"0", "0", "0", "0", "0", "0", "6", "6", "0", "0", "0", "0"}) {
        var ball = Cricket.play(fresh, code);
        db.insert(ball);
        picks.settle(ball);
      }
      assertEquals(40, picks.leaders().getFirst().getInteger("points"));
    }
  }
}
