package live;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import live.ai.Facts;
import live.matches.*;
import live.predictions.Picks;
import live.simulation.*;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.mongodb.core.MongoTemplate;

class EngineTest {
  @Test
  void extra() {
    var g = Game.fresh();
    var f = g.first;
    Cricket.play(g, "Wd");
    assertEquals(2, Picks.upcoming(g));
    Cricket.play(g, "Nb");
    assertEquals(0, f.legal);
    assertEquals(2, f.runs);
    Cricket.play(g, "W");
    assertEquals(0, f.wickets);
    Cricket.play(g, "3");
    assertEquals(1, f.striker);
    for (String s : new String[] {"2", "4", "6", "0"}) Cricket.play(g, s);
    assertEquals(0, f.striker);
    assertEquals(17, f.runs);
    assertEquals(6, f.legal);
    assertEquals(17, g.second.players.get(6).conceded);
    assertEquals(2, Picks.upcoming(g));
    Cricket.play(g, "Wd");
    assertEquals(3, Picks.upcoming(g));
    assertEquals(1, f.overRuns);
    assertTrue(Facts.lines(g).get("firstBoundary").contains("1 fours and 1 sixes"));
    assertTrue(Facts.lines(g).get("firstTop").contains(f.players.get(1).name));
  }

  @Test
  void chase() {
    var g = Game.fresh();
    for (int i = 0; i < 120; i++) Cricket.play(g, "1");
    assertEquals(121, g.target);
    g.innings = 2;
    for (int i = 0; i < 20; i++) Cricket.play(g, "6");
    Cricket.play(g, "Wd");
    assertTrue(g.result.contains("10 wickets"));
  }

  @Test
  void tie() {
    var g = Game.fresh();
    for (int i = 0; i < 10; i++) Cricket.play(g, "W");
    g.innings = 2;
    for (int i = 0; i < 10; i++) Cricket.play(g, "W");
    assertEquals("Match tied", g.result);
  }

  @Test
  void persistence() {
    var db = mock(MongoTemplate.class);
    var s = spy(new Store(db));
    var g = Game.fresh();
    g.seq = 99;
    g.result = "done";
    doReturn(g).when(s).restore();
    var bus = mock(ApplicationEventPublisher.class);
    var e = new Engine(s, new ObjectMapper(), bus);
    e.tick();
    assertEquals(100, e.game.seq);
    assertEquals(2, e.game.cycle);
    var order = inOrder(db, s, bus);
    order.verify(db).insert(any(Ball.class));
    order.verify(bus).publishEvent(any(Ball.class));
    order.verify(s).checkpoint(e.game);
    assertEquals("done", e.game.previousResult);
    assertEquals(
        e.game.decision.equals("bat") ? e.game.first.team : e.game.second.team, e.game.tossWinner);
  }
}
