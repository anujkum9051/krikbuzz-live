package live.ai;

import static org.junit.jupiter.api.Assertions.*;

import live.matches.*;
import live.simulation.Cricket;
import org.junit.jupiter.api.Test;

class OpeningTest {
  @Test
  void verifiesEachSequenceInAnAsynchronousBatch() throws Exception {
    var db = org.mockito.Mockito.mock(org.springframework.data.mongodb.core.MongoTemplate.class);
    var store = new live.matches.Store(db);
    var hub = org.mockito.Mockito.mock(live.realtime.Hub.class);
    org.mockito.Mockito.when(
            db.updateFirst(
                org.mockito.ArgumentMatchers.any(
                    org.springframework.data.mongodb.core.query.Query.class),
                org.mockito.ArgumentMatchers.any(
                    org.springframework.data.mongodb.core.query.Update.class),
                org.mockito.ArgumentMatchers.eq(Ball.class)))
        .thenReturn(com.mongodb.client.result.UpdateResult.acknowledged(1, 1L, null));
    var output = new java.util.concurrent.CompletableFuture<String>();
    var ai =
        new Groq(null, hub, store, null, new Budget(10, 100)) {
          @Override
          java.util.concurrent.CompletableFuture<String> call(String sys, String data) {
            assertEquals("1 one run\n2 wide\n3 wicket\n", data);
            return output;
          }
        };
    ai.key = "test";
    try {
      var game = Game.fresh();
      var first = Cricket.play(game, "1");
      ai.describe(first);
      ai.describe(Cricket.play(game, "Wd"));
      var last = Cricket.play(game, "W");
      ai.describe(last);
      org.mockito.Mockito.verifyNoInteractions(hub);
      output.complete(
          """
          3 BOWL dismisses BAT.
          2 BAT scores six runs off BOWL.
          1 BAT takes one run off BOWL.
          """);
      org.mockito.Mockito.verify(hub, org.mockito.Mockito.timeout(5000))
          .commentary(
              1, first.batter() + " takes one run off " + first.bowler() + ".", "groq-line");
      org.mockito.Mockito.verify(hub, org.mockito.Mockito.timeout(5000))
          .commentary(3, last.bowler() + " dismisses " + last.batter() + ".", "groq-line");
      org.mockito.Mockito.verifyNoMoreInteractions(hub);
    } finally {
      ai.shutdown();
    }
  }

  @Test
  void rejectsFabrication() {
    var b = Cricket.play(Game.fresh(), "1");
    assertEquals(
        b.batter() + " takes a single off " + b.bowler() + ".",
        Groq.validated(b, "BAT takes a single off BOWL."));
    assertEquals(
        b.batter() + " scores one run off " + b.bowler() + ".",
        Groq.validated(b, "Ravi scores one run off Dev."));
    assertNull(Groq.validated(b, "Dev scores one run off Ravi."));
    for (var line :
        new String[] {
          "BAT hits a six off BOWL.",
          "BOWL scores one run off BAT.",
          "BAT takes a single off BOWL. 999 runs!",
          "Joe scores one run off BOWL.",
          "BAT hits a six through cover."
        }) assertNull(Groq.validated(b, line));
  }

  @Test
  void allOutcomes() {
    String[] codes = {"W", "Wd", "Nb", "0", "1", "2", "3", "4", "6"};
    String[] lines = {
      "BOWL dismisses BAT.",
      "BOWL bowls a wide to BAT.",
      "BOWL bowls a no-ball to BAT.",
      "BOWL bowls a dot ball to BAT.",
      "BAT scores one run off BOWL.",
      "BAT scores two runs off BOWL.",
      "BAT takes three runs off BOWL.",
      "BAT hits a four off BOWL.",
      "BAT hits BOWL for six!"
    };
    for (int i = 0; i < codes.length; i++) {
      var b = Cricket.play(Game.fresh(), codes[i]);
      for (int j = 0; j < codes.length; j++)
        assertEquals(i == j, Groq.validated(b, lines[j]) != null);
    }
  }
}
