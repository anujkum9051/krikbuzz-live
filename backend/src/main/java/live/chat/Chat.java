package live.chat;

import static org.springframework.data.mongodb.core.query.Criteria.*;
import static org.springframework.data.mongodb.core.query.Query.*;

import java.util.*;
import live.matches.Store;
import live.realtime.Hub;
import org.springframework.data.mongodb.core.index.*;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches/demo/chat")
public class Chat {
  @Document("chat_messages")
  @CompoundIndex(def = "{'user':1,'timestamp':-1}")
  public record Message(
      String id,
      String user,
      String name,
      String message,
      @Indexed long timestamp,
      String moderation) {}

  record Input(String message) {}

  final Store store;
  final Hub hub;
  final Moderator mod;

  public Chat(Store s, Hub h, Moderator m) {
    store = s;
    hub = h;
    mod = m;
  }

  @GetMapping
  List<Message> recent() {
    return store
        .db
        .find(
            new org.springframework.data.mongodb.core.query.Query()
                .with(org.springframework.data.domain.Sort.by("timestamp").descending())
                .limit(50),
            Message.class)
        .reversed();
  }

  @PostMapping
  Message post(@RequestBody Input input, @AuthenticationPrincipal Jwt jwt) {
    String body = input.message == null ? "" : input.message.strip();
    if (body.isEmpty() || body.length() > 280)
      throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
    String verdict = mod.check(body);
    if (verdict.equals("block"))
      throw new ResponseStatusException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY);
    synchronized (this) {
      String uid = jwt.getSubject();
      long now = System.currentTimeMillis();
      if (store.db.count(
              query(where("user").is(uid).and("timestamp").gt(now - 10000)), Message.class)
          >= 5)
        throw new ResponseStatusException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS);
      Message msg =
          store.db.insert(new Message(null, uid, jwt.getClaimAsString("name"), body, now, verdict));
      hub.send(Map.of("type", "chat", "message", msg));
      return msg;
    }
  }
}
