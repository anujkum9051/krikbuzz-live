package live.realtime;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;
import static org.springframework.http.HttpStatus.*;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jwt.*;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import live.matches.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches/demo/wickets")
public class Wickets {
  @Document("wicket_subscriptions")
  public record Device(String id, String owner, String endpoint) {}

  public record Choice(String endpoint, boolean enabled) {}

  private final Store store;
  private final ECKey key;
  private final String contact, publicKey;
  private final HttpClient http =
      HttpClient.newBuilder()
          .connectTimeout(Duration.ofSeconds(3))
          .followRedirects(HttpClient.Redirect.NEVER)
          .build();
  private final ThreadPoolExecutor worker =
      new ThreadPoolExecutor(
          1,
          1,
          0,
          TimeUnit.SECONDS,
          new ArrayBlockingQueue<>(8),
          Thread.ofVirtual().factory(),
          new ThreadPoolExecutor.DiscardOldestPolicy());

  public Wickets(Store store, String json, String contact) throws Exception {
    this(store, json, contact, false, "");
  }

  @org.springframework.beans.factory.annotation.Autowired
  public Wickets(
      Store store,
      @Value("${VAPID_JWK:}") String json,
      @Value("${VAPID_CONTACT:}") String contact,
      @Value("${KB_MANAGED_PUSH:false}") boolean managed,
      @Value("${VAPID_WRAP_SECRET:${JWT_SECRET}}") String protection)
      throws Exception {
    this.store = store;
    this.contact = contact.isBlank() && managed ? "https://github.com/anujkum9051" : contact;
    ECKey resolved = null;
    if (this.contact.startsWith("mailto:") || this.contact.startsWith("https://")) {
      if (!json.isBlank()) resolved = ECKey.parse(json);
      else if (managed)
        try {
          resolved = PushIdentity.load(store.db, protection);
        } catch (Exception unavailable) {
          org.slf4j.LoggerFactory.getLogger(Wickets.class)
              .warn(
                  "Push identity unavailable. Keep the original wrapping secret or restore explicit"
                      + " VAPID configuration.");
        }
    }
    key = resolved;
    publicKey = key == null ? "" : encode(key);
  }

  static String encode(ECKey key) {
    byte[] raw = new byte[65];
    raw[0] = 4;
    System.arraycopy(key.getX().decode(), 0, raw, 1, 32);
    System.arraycopy(key.getY().decode(), 0, raw, 33, 32);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
  }

  @GetMapping
  public Map<String, String> config() {
    return Map.of("publicKey", publicKey);
  }

  static boolean allowed(String value) {
    if (value == null || value.length() > 2048) return false;
    try {
      var u = URI.create(value);
      return "https".equals(u.getScheme())
          && u.getUserInfo() == null
          && u.getPort() == -1
          && u.getFragment() == null
          && u.getHost() != null
          && Set.of("fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com")
              .contains(u.getHost())
          && u.getRawPath().length() > 2;
    } catch (IllegalArgumentException e) {
      return false;
    }
  }

  @PostMapping
  public synchronized Map<String, Boolean> save(
      @AuthenticationPrincipal Jwt jwt, @RequestBody Choice choice) {
    if (key == null) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
    if (!allowed(choice.endpoint)) throw new ResponseStatusException(BAD_REQUEST);
    String owner = jwt.getSubject();
    var q = query(where("owner").is(owner).and("endpoint").is(choice.endpoint));
    if (!choice.enabled) store.db.remove(q, Device.class);
    else if (!store.db.exists(q, Device.class)) {
      if (store.db.count(query(where("owner").is(owner)), Device.class) >= 4)
        throw new ResponseStatusException(TOO_MANY_REQUESTS);
      store.db.insert(new Device(null, owner, choice.endpoint));
    }
    return Map.of("enabled", choice.enabled);
  }

  HttpRequest request(URI u) throws Exception {
    var now = Instant.now();
    var claims =
        new JWTClaimsSet.Builder()
            .audience("https://" + u.getHost())
            .subject(contact)
            .expirationTime(Date.from(now.plusSeconds(3600)))
            .build();
    var jwt =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.ES256).type(JOSEObjectType.JWT).build(), claims);
    jwt.sign(new ECDSASigner(key));
    return HttpRequest.newBuilder(u)
        .header("TTL", "60")
        .header("Authorization", "vapid t=" + jwt.serialize() + ", k=" + publicKey)
        .timeout(Duration.ofSeconds(5))
        .POST(HttpRequest.BodyPublishers.noBody())
        .build();
  }

  @EventListener
  public void wicket(Ball b) {
    if (key == null || !b.outcome().equals("W")) return;
    worker.execute(
        () -> {
          try (var devices =
              store.db.stream(
                  new org.springframework.data.mongodb.core.query.Query(), Device.class)) {
            devices.forEach(
                d -> {
                  if (!allowed(d.endpoint) || System.currentTimeMillis() - b.timestamp() > 60000)
                    return;
                  try {
                    int result =
                        http.send(
                                request(URI.create(d.endpoint)),
                                HttpResponse.BodyHandlers.discarding())
                            .statusCode();
                    if (result == 404 || result == 410) store.db.remove(d);
                  } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                  } catch (Exception ignored) {
                  }
                });
          }
        });
  }
}
