package live.auth;

import jakarta.servlet.http.HttpServletResponse;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

@Component
public class Sessions {
  @Document("fan_sessions")
  record Entry(String id, String user, @Indexed(expireAfter = "0s") Instant expires) {}

  private final MongoTemplate db;
  private final SecureRandom random = new SecureRandom();

  Sessions(MongoTemplate db) {
    this.db = db;
  }

  static String digest(String raw) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256")
                  .digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
  }

  private void cookie(HttpServletResponse r, String value) {
    r.addHeader(
        "Set-Cookie",
        ResponseCookie.from("__Host-kb", value)
            .path("/")
            .secure(true)
            .httpOnly(true)
            .sameSite("None")
            .partitioned(true)
            .maxAge(Duration.ofDays(value.isEmpty() ? 0 : 30))
            .build()
            .toString());
  }

  String start(String user, HttpServletResponse r) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    var raw = HexFormat.of().formatHex(bytes);
    var id = digest(raw);
    db.insert(new Entry(id, user, Instant.now().plus(Duration.ofDays(30))));
    cookie(r, raw);
    return id;
  }

  Entry find(String id) {
    if (id == null) return null;
    var entry = db.findById(id, Entry.class);
    return entry != null && entry.expires.isAfter(Instant.now()) ? entry : null;
  }

  public boolean valid(Jwt token) {
    var entry = find(token.getClaimAsString("sid"));
    return entry != null
        && entry.user.equals(token.getSubject())
        && token.getExpiresAt().isAfter(Instant.now());
  }

  void end(String raw, HttpServletResponse r) {
    var entry = find(digest(raw));
    if (entry != null) db.remove(entry);
    cookie(r, "");
  }
}
