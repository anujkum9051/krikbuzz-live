package live;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mongodb.client.MongoClients;
import java.util.UUID;
import live.matches.*;
import live.simulation.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.*;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;

class RecoveryTest {
  final ObjectMapper json = new ObjectMapper();
  final ApplicationEventPublisher bus = mock(ApplicationEventPublisher.class);
  final MongoTemplate db = mock(MongoTemplate.class);
  final Store store = spy(new Store(db));

  @Test
  void repairsStaleCheckpointUsingBallIdAndWholeScore() {
    var stale = Game.fresh();
    stale.seq = 64;
    var score = Game.fresh();
    score.seq = 65;
    var ball = Cricket.play(score, "Nb");
    score.seq = 0; // inconsistent embedded counter in a legacy snapshot
    when(db.findById("demo", Game.class)).thenReturn(stale);
    when(db.findOne(any(Query.class), eq(Ball.class))).thenReturn(ball);
    var engine = new Engine(store, json, bus);
    assertEquals(66, engine.game.seq);
    assertTrue(engine.game.first.freeHit);
    assertEquals(1, engine.game.first.extras);
    verify(store).checkpoint(score);
    engine.tick();
    assertEquals(67, engine.game.seq);
  }

  @Test
  void preservesPauseButPrefersRecordedScoreAtSameSequence() {
    var saved = Game.fresh();
    saved.seq = 1;
    saved.paused = true;
    when(db.findById("demo", Game.class)).thenReturn(saved);
    when(db.findOne(any(Query.class), eq(Ball.class))).thenReturn(Cricket.play(Game.fresh(), "6"));
    var engine = new Engine(store, json, bus);
    engine.tick();
    assertEquals(6, engine.game.first.runs);
    assertTrue(engine.game.paused);
    verify(db, never()).insert(any(Ball.class));
  }

  @Test
  void lostAcknowledgementAdoptsCommittedStateOnly() {
    var engine = new Engine(store, json, bus);
    var winner = Cricket.play(Game.fresh(), "4");
    when(db.findOne(any(Query.class), eq(Ball.class))).thenReturn(winner);
    when(db.insert(any(Ball.class))).thenThrow(new DataAccessResourceFailureException("timeout"));
    engine.tick();
    assertSame(winner.state(), engine.game);
    verify(bus).publishEvent(new Engine.Recovered(0, 1));
    verify(bus, never()).publishEvent(any(Ball.class));
  }

  @Test
  void failedInsertWithoutNewBallDoesNotInventProgress() {
    var engine = new Engine(store, json, bus);
    when(db.insert(any(Ball.class))).thenThrow(new DuplicateKeyException("other index"));
    assertThrows(DuplicateKeyException.class, engine::tick);
    assertEquals(0, engine.game.seq);
    verifyNoInteractions(bus);
  }

  @Test
  void checkpointFailureCannotReuseAnInsertedId() {
    var engine = new Engine(store, json, bus);
    doThrow(new DataAccessResourceFailureException("timeout")).doNothing()
        .when(store).checkpoint(any());
    assertThrows(DataAccessResourceFailureException.class, engine::tick);
    assertEquals(1, engine.game.seq);
    engine.tick();
    assertEquals(2, engine.game.seq);
    verify(bus, times(2)).publishEvent(any(Ball.class));
  }

  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void overlappingSchedulersShareOneDeadlineAndNeverCatchUpInBursts() throws Exception {
    try (var client = MongoClients.create("mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var mongo = new MongoTemplate(client, "clock_" + UUID.randomUUID().toString().replace("-", ""));
      var storage = new Store(mongo);
      var first = new Engine(storage, json, bus);
      var second = new Engine(storage, json, bus);
      var a = new DeliveryClock(first, storage, 60000);
      var b = new DeliveryClock(second, storage, 60000);
      a.pulse();
      b.pulse();
      assertEquals(1, first.game.seq);
      assertEquals(1, second.game.seq);
      // Expire only this test's Mongo deadline. Fresh workers have no local wake timer.
      mongo.getCollection("simulation_clock").updateOne(
          new org.bson.Document("_id","demo"),
          new org.bson.Document("$set",new org.bson.Document("next",new java.util.Date(0))));
      a = new DeliveryClock(first, storage, 60000);
      b = new DeliveryClock(second, storage, 60000);
      b.pulse();
      a.pulse();
      b.pulse();
      assertEquals(2, first.game.seq);
      assertEquals(2, second.game.seq);
      assertEquals(2, mongo.getCollection("balls").countDocuments());
      assertThrows(org.springframework.web.server.ResponseStatusException.class,
          () -> first.control("step"));
    }
  }

  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void realMongoCollisionAndRestart() {
    String port = System.getProperty("recovery.mongoPort");
    try (var client = MongoClients.create("mongodb://127.0.0.1:" + port)) {
      var mongo = new MongoTemplate(client, "recovery_" + UUID.randomUUID().toString().replace("-", ""));
      var storage = new Store(mongo);
      var prior = Game.fresh();
      prior.seq = 65;
      prior.first.legal = 65;
      prior.first.runs = 100;
      prior.first.wickets = 3;
      mongo.insert(prior);
      var stale = new Engine(storage, json, bus);
      var committed = Cricket.play(prior, "4");
      mongo.insert(committed); // crash before writing matches
      var restarted = new Engine(storage, json, bus);
      assertEquals(66, restarted.game.seq);
      assertEquals(104, restarted.game.first.runs);
      assertEquals(66, mongo.findById("demo", Game.class).seq);
      stale.tick(); // real duplicate _id from another simulator
      assertEquals(66, stale.game.seq);
      assertEquals(104, stale.game.first.runs);
      verify(bus).publishEvent(new Engine.Recovered(65, 66));
      stale.tick();
      assertEquals(67, stale.game.seq);
      storage.checkpoint(restarted.game); // delayed stale checkpoint
      assertEquals(67, mongo.findById("demo", Game.class).seq);
      assertEquals("4", mongo.findById(66L, Ball.class).outcome());
      assertEquals(2, mongo.getCollection("balls").countDocuments());
      stale.control("pause");
      var restored = new Engine(storage, json, bus);
      assertEquals(json.valueToTree(stale.game), json.valueToTree(restored.game));
    }
  }
}
