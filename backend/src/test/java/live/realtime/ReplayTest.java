package live.realtime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.util.*;
import java.util.concurrent.*;
import live.matches.*;
import live.simulation.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.*;

class ReplayTest {
  @Test
  void recentReplaySharesFramesAndIncludesAiPatch() throws Exception {
    Engine engine = mock(Engine.class);
    engine.game = Game.fresh();
    var store = mock(Store.class);
    var json = new ObjectMapper();
    var hub = new Hub(engine, store, json);
    hub.ball(Cricket.play(engine.game, "Wd"));
    hub.commentary(1, "Updated line", "groq");
    var socket = mock(WebSocketSession.class);
    when(socket.getUri()).thenReturn(URI.create("ws://localhost/ws?matchId=demo&since=0&sync=1"));
    when(socket.isOpen()).thenReturn(true);
    var frames = new LinkedBlockingQueue<String>();
    doAnswer(
            i -> {
              frames.add(((TextMessage) i.getArgument(0)).getPayload());
              return null;
            })
        .when(socket)
        .sendMessage(any());
    hub.afterConnectionEstablished(socket);
    assertEquals("sync", json.readTree(frames.poll(5, TimeUnit.SECONDS)).get("type").asText());
    var replay = json.readTree(frames.poll(5, TimeUnit.SECONDS));
    assertEquals(1, replay.get("seq").asInt());
    assertEquals("Updated line", replay.get("commentary").asText());
    verifyNoInteractions(store);
    hub.close(socket);
  }

  @Test
  void incomingWhileReplayPaused() throws Exception {
    Engine engine = mock(Engine.class);
    engine.game = Game.fresh();
    Ball first = Cricket.play(engine.game, "1");
    Store store = mock(Store.class);
    ObjectMapper json = new ObjectMapper();
    Hub hub = new Hub(engine, store, json);
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    when(store.page(0, 1))
        .thenAnswer(
            i -> {
              entered.countDown();
              assertTrue(release.await(10, TimeUnit.SECONDS));
              return List.of(first);
            });
    var socket = mock(WebSocketSession.class);
    when(socket.getUri()).thenReturn(URI.create("ws://localhost/ws?matchId=demo&since=0"));
    var seq = new LinkedBlockingQueue<Integer>();
    when(socket.isOpen()).thenReturn(true);
    doAnswer(
            i -> {
              TextMessage text = i.getArgument(0);
              seq.add(json.readTree(text.getPayload()).get("seq").asInt());
              return null;
            })
        .when(socket)
        .sendMessage(any());
    hub.afterConnectionEstablished(socket);
    assertTrue(entered.await(10, TimeUnit.SECONDS));
    Game next = json.convertValue(engine.game, Game.class);
    hub.ball(Cricket.play(next, "Wd"));
    hub.ball(Cricket.play(next, "4"));
    assertTrue(seq.isEmpty());
    release.countDown();
    for (int n = 1; n <= 3; n++) assertEquals(n, seq.poll(10, TimeUnit.SECONDS));
    assertTrue(seq.isEmpty());
    hub.close(socket);
  }
}
