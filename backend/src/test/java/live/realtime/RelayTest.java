package live.realtime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.concurrent.*;
import live.matches.*;
import live.simulation.Engine;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.WebSocketSession;

class RelayTest {
  @Test
  void headIsOnlyAHintAndRawBallsCannotBeInjected() {
    var e = mock(Engine.class);
    e.game = Game.fresh();
    e.game.seq = 8;
    var hub = new Hub(e, mock(Store.class), new ObjectMapper());
    var queue = new ArrayBlockingQueue<String>(8);
    hub.clients.put(mock(WebSocketSession.class), queue);
    hub.receive("{\"type\":\"ball\",\"seq\":9000}");
    hub.receive("{\"type\":\"head\",\"seq\":8}");
    assertTrue(queue.isEmpty());
    verifyNoInteractions(e);
    hub.receive("{\"type\":\"head\",\"seq\":9}");
    verify(e).synchronizeHead();
    var chat = "{\"type\":\"chat\",\"message\":\"test\"}";
    hub.receive(chat);
    assertEquals(chat, queue.remove());
    assertTrue(queue.isEmpty());
    assertThrows(
        IllegalArgumentException.class,
        () -> new RedisFeed("redis://example.com", "test", s -> {}));
  }

  @Test
  @org.junit.jupiter.api.condition.EnabledIfSystemProperty(named = "relay.port", matches = "[0-9]+")
  void loopbackPubSub() throws Exception {
    var a = new LinkedBlockingQueue<String>();
    var b = new LinkedBlockingQueue<String>();
    String channel = java.util.UUID.randomUUID().toString(),
        url = "redis://127.0.0.1:" + System.getProperty("relay.port");
    try (var left = new RedisFeed(url, channel, a::offer);
        var right = new RedisFeed(url, channel, b::offer)) {
      for (int i = 0; i < 20 && b.isEmpty(); i++) {
        left.offer("probe");
        Thread.sleep(100);
      }
      assertEquals("probe", b.poll(2, TimeUnit.SECONDS));
      assertTrue(a.isEmpty());
      right.offer("ack");
      assertEquals("ack", a.poll(3, TimeUnit.SECONDS));
    }
  }
}
