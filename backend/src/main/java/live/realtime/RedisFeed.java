package live.realtime;

import java.net.URI;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import redis.clients.jedis.*;

/** Best-effort notifications only. Durable balls are always read from Mongo. */
final class RedisFeed implements AutoCloseable {
  private final String origin = UUID.randomUUID() + " ";
  private final BlockingQueue<String> outbound = new ArrayBlockingQueue<>(256);
  private final URI endpoint;
  private final String channel;
  private final Consumer<String> receiver;
  private volatile boolean stopped;
  private volatile Jedis subscriber;
  private final Thread input, output;
  private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(RedisFeed.class);

  RedisFeed(String url, String channel, Consumer<String> receiver) {
    try {
      endpoint = URI.create(url);
      if (endpoint.getHost() == null
          || !("rediss".equals(endpoint.getScheme())
              || ("redis".equals(endpoint.getScheme())
                  && Set.of("localhost", "127.0.0.1", "[::1]").contains(endpoint.getHost()))))
        throw new IllegalArgumentException();
    } catch (Exception e) {
      throw new IllegalArgumentException("Redis requires TLS except on loopback");
    }
    this.channel = channel;
    this.receiver = receiver;
    input = Thread.ofPlatform().daemon().name("kb-redis-in").start(() -> retry(this::listen));
    output = Thread.ofPlatform().daemon().name("kb-redis-out").start(() -> retry(this::write));
  }

  private Jedis connect() {
    if (endpoint.getScheme().equals("rediss"))
      return new Jedis(
          endpoint,
          2000,
          2000,
          (javax.net.ssl.SSLSocketFactory) javax.net.ssl.SSLSocketFactory.getDefault(),
          new javax.net.ssl.SSLParameters(),
          javax.net.ssl.HttpsURLConnection.getDefaultHostnameVerifier());
    return new Jedis(endpoint, 2000);
  }

  private void retry(Runnable op) {
    long delay = 1000;
    while (!stopped)
      try {
        op.run();
      } catch (RuntimeException ex) {
        if (stopped) return;
        LOG.warn(
            "Redis link interrupted ({}), using MongoDB replay", ex.getClass().getSimpleName());
        try {
          Thread.sleep(delay);
        } catch (InterruptedException stop) {
          return;
        }
        delay = Math.min(30000, delay * 2);
      }
  }

  private void listen() {
    try (var client = connect()) {
      subscriber = client;
      if (stopped) return;
      client.subscribe(
          new JedisPubSub() {
            @Override
            public void onMessage(String ch, String msg) {
              if (msg.length() > 37
                  && msg.length() < 262144
                  && !msg.startsWith(origin)
                  && msg.charAt(36) == ' ') receiver.accept(msg.substring(37));
            }
          },
          channel);
    } finally {
      subscriber = null;
    }
  }

  private void write() {
    try (var client = connect()) {
      while (!stopped) client.publish(channel, origin + outbound.take());
    } catch (InterruptedException stop) {
      Thread.currentThread().interrupt();
    }
  }

  void offer(String message) {
    if (!outbound.offer(message)) LOG.warn("Redis queue full, dropping transient notification");
  }

  public void close() {
    stopped = true;
    output.interrupt();
    input.interrupt();
    var sub = subscriber;
    if (sub != null) sub.close();
  }
}
