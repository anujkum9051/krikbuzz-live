package live.auth;

import static org.springframework.http.HttpStatus.*;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import live.users.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class Auth {
  final Users users;
  final Sessions sessions;

  @Value("${ACCESS_SECONDS:900}")
  long lifetime;

  final BCryptPasswordEncoder bcrypt;
  final JwtEncoder encoder;

  Auth(
      Users users,
      Sessions sessions,
      BCryptPasswordEncoder bcrypt,
      JwtEncoder encoder,
      @Value("${ADMIN_EMAIL:}") String email,
      @Value("${ADMIN_PASSWORD:}") String password) {
    this.users = users;
    this.sessions = sessions;
    this.bcrypt = bcrypt;
    this.encoder = encoder;
    if (!email.isBlank()) {
      var old = users.findByEmail(normal(email));
      if (old == null && password.length() >= 14 && password.getBytes().length <= 72)
        users.insert(new Fan(null, normal(email), "Match desk", bcrypt.encode(password), "ADMIN"));
      else if (old == null || !old.role().equals("ADMIN"))
        throw new IllegalStateException("Check admin configuration or email conflict");
    }
  }

  String normal(String s) {
    return s.trim().toLowerCase(Locale.ROOT);
  }

  record Form(
      @Email @NotBlank @Size(max = 200) String email,
      @NotBlank @Size(min = 8, max = 72) String password,
      @Size(max = 32) String name) {}

  @PostMapping("/api/auth/signup")
  Object signup(@Valid @RequestBody Form f, HttpServletResponse r) {
    if (f.name == null || f.name.isBlank() || f.password.getBytes().length > 72)
      throw new ResponseStatusException(BAD_REQUEST);
    return session(
        users.insert(
            new Fan(null, normal(f.email), f.name.trim(), bcrypt.encode(f.password), "FAN")),
        r);
  }

  @PostMapping("/api/auth/login")
  Object login(@Valid @RequestBody Form f, HttpServletResponse r) {
    Fan u = users.findByEmail(normal(f.email));
    if (u == null || f.password.getBytes().length > 72 || !bcrypt.matches(f.password, u.hash()))
      throw new ResponseStatusException(UNAUTHORIZED);
    return session(u, r);
  }

  Object session(Fan u, HttpServletResponse r) {
    return access(u, sessions.start(u.id(), r));
  }

  @PostMapping("/api/auth/refresh")
  Object refresh(
      @CookieValue(name = "__Host-kb", defaultValue = "") String raw,
      @RequestHeader("X-KB-Session") String header) {
    var entry = sessions.find(Sessions.digest(raw));
    if (entry == null || !"1".equals(header)) throw new ResponseStatusException(UNAUTHORIZED);
    return access(
        users.findById(entry.user()).orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED)),
        entry.id());
  }

  @PostMapping("/api/auth/logout")
  Object logout(
      @CookieValue(name = "__Host-kb", defaultValue = "") String raw,
      @RequestHeader("X-KB-Session") String header,
      HttpServletResponse r) {
    if (!"1".equals(header)) throw new ResponseStatusException(FORBIDDEN);
    sessions.end(raw, r);
    return Map.of("status", "ok");
  }

  Object access(Fan u, String sid) {
    var now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .subject(u.id())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(lifetime))
            .claim("sid", sid)
            .claim("scope", u.role())
            .claim("name", u.name())
            .build();
    return Map.of(
        "token",
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue(),
        "user",
        Map.of("id", u.id(), "name", u.name(), "role", u.role(), "email", u.email()));
  }
}
