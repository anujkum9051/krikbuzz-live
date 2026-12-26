package live.realtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.util.concurrent.*;
import live.matches.*;
import live.simulation.Engine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

@Configuration
@EnableWebSocket
public class Hub extends TextWebSocketHandler implements WebSocketConfigurer {
  final Engine engine;
  final Store store;
  // Share a bounded, already-encoded prefix among simultaneous reconnects.
  // A cold cache or older cursor always falls back to durable Mongo pages.
  private final ConcurrentNavigableMap<Long, String> recent = new ConcurrentSkipListMap<>();
  final ObjectMapper json;
  final Map<WebSocketSession, BlockingQueue<String>> clients = new ConcurrentHashMap<>();

  @Value("${FRONTEND_URL:http://localhost:5173}")
  String origin;

  public Hub(Engine e, Store s, ObjectMapper j) {
    engine = e;
    store = s;
    json = j;
  }

  private RedisFeed feed;

  @Value("${KB_REDIS_URL:}")
  String redisUrl;

  @Value("${KB_REDIS_CHANNEL:krikbuzz.demo.v1}")
  String channel;

  @jakarta.annotation.PostConstruct
  void connect() {
    if (!redisUrl.isBlank()) feed = new RedisFeed(redisUrl, channel, this::receive);
  }

  @jakarta.annotation.PreDestroy
  void stop() {
    if (feed != null) feed.close();
  }

  void receive(String msg) {
    try {
      var node = json.readTree(msg);
      switch (node.path("type").asText()) {
        case "head" -> {
          if (node.path("seq").asLong() > engine.game.seq) engine.synchronizeHead();
        }
        case "commentary" -> {
          long seq = node.path("seq").asLong();
          if (seq > engine.game.seq) engine.synchronizeHead();
          patch(seq, node.path("commentary").asText(), node.path("source").asText());
          local(msg);
        }
        case "chat", "summary", "leaderboard", "predictionChanged" -> local(msg);
        default -> {} // Never forward a raw ball or control command.
      }
    } catch (Exception ignored) {
      org.slf4j.LoggerFactory.getLogger(Hub.class)
          .warn("Relay event unavailable, retaining local feed");
    }
  }

  public void registerWebSocketHandlers(WebSocketHandlerRegistry r) {
    r.addHandler(this, "/ws").setAllowedOrigins(origin);
  }

  public void afterConnectionEstablished(WebSocketSession s) throws Exception {
    var params = UriComponentsBuilder.fromUri(s.getUri()).build().getQueryParams();
    long since;
    try {
      since = Long.parseLong(params.getFirst("since") == null ? "0" : params.getFirst("since"));
    } catch (NumberFormatException e) {
      s.close(CloseStatus.BAD_DATA);
      return;
    }
    var q = new ArrayBlockingQueue<String>(512);
    long end;
    synchronized (engine) {
      end = engine.game.seq;
      if (!"demo".equals(params.getFirst("matchId")) || since < 0 || since > end) {
        s.close(CloseStatus.BAD_DATA);
        return;
      }
      clients.put(s, q);
    }
    if ("1".equals(params.getFirst("sync"))) {
      try {
        s.sendMessage(new TextMessage(json.writeValueAsString(Map.of("type", "sync", "seq", end))));
      } catch (Exception ex) {
        close(s);
        return;
      }
    }
    Thread.startVirtualThread(() -> pump(s, q, since, end));
  }

  void pump(WebSocketSession s, BlockingQueue<String> q, long cursor, long end) {
    try {
      while (cursor < end && s.isOpen()) {
        var cached = recent.get(cursor + 1);
        if (cached != null) {
          s.sendMessage(new TextMessage(cached));
          cursor++;
          continue;
        }
        var page = store.page(cursor, end);
        if (page.isEmpty()) return;
        for (var b : page) {
          s.sendMessage(new TextMessage(json.writeValueAsString(b)));
          cursor = b.seq();
        }
      }
      while (s.isOpen()) {
        String msg = q.poll(6, TimeUnit.SECONDS);
        s.sendMessage(new TextMessage(msg == null ? "{\"type\":\"ping\"}" : msg));
      }
    } catch (Exception ignored) {
    } finally {
      close(s);
    }
  }

  void close(WebSocketSession s) {
    clients.remove(s);
    try {
      s.close();
    } catch (Exception ignored) {
    }
  }

  public void afterConnectionClosed(WebSocketSession s, CloseStatus status) {
    clients.remove(s);
  }

  @EventListener
  public void control(Game g) {
    send(Map.of("type", "control", "paused", g.paused, "seq", g.seq));
  }

  @Order(0)
  @EventListener
  public void ball(Ball b) {
    send(b);
    if (feed != null) feed.offer("{\"type\":\"head\",\"seq\":" + b.seq() + "}");
  }

  // Backfill connected sockets without triggering duplicate push alerts or AI jobs.
  @EventListener
  public void recovered(Engine.Recovered gap) {
    long cursor = gap.after();
    while (cursor < gap.through()) {
      var page = store.page(cursor, gap.through());
      if (page.isEmpty()) throw new IllegalStateException("Missing delivery after " + cursor);
      for (Ball b : page) {
        send(b);
        cursor = b.seq();
      }
    }
  }

  public void commentary(long seq, String text, String source) {
    patch(seq, text, source);
    send(Map.of("type", "commentary", "seq", seq, "commentary", text, "source", source));
  }

  private void patch(long seq, String text, String source) {
    recent.computeIfPresent(
        seq,
        (id, old) -> {
          try {
            var line = (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(old);
            return json.writeValueAsString(line.put("commentary", text).put("source", source));
          } catch (Exception e) {
            return null;
          }
        });
  }

  public void send(Object event) {
    try {
      String msg = json.writeValueAsString(event);
      if (event instanceof Ball b) {
        recent.put(b.seq(), msg);
        while (recent.size() > 128) recent.pollFirstEntry();
      }
      local(msg);
      if (feed != null && event instanceof Map<?, ?> map && !"control".equals(map.get("type")))
        feed.offer(msg);
    } catch (Exception ex) {
      throw new IllegalStateException(ex);
    }
  }

  private void local(String msg) {
    clients.forEach(
        (s, q) -> {
          if (!q.offer(msg)) Thread.startVirtualThread(() -> close(s));
        });
  }
}
