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

  record Input(@com.fasterxml.jackson.annotation.JsonAlias("message") String text) {}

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
    String body = input.text == null ? "" : input.text.strip();
    if (body.isEmpty() || body.length() > 280)
      throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
    String verdict = mod.check(body);
    if (verdict.equals("block"))
      throw new ResponseStatusException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY);
    String uid = jwt.getSubject();
    long now = System.currentTimeMillis();
    // Atomically reserve a slot across JVMs. Keep only the last five timestamps.
    var quota = store.db.getCollection("chat_windows");
    var filter =
        new org.bson.Document("_id", uid)
            .append(
                "$or",
                List.of(
                    new org.bson.Document("recent.4", new org.bson.Document("$exists", false)),
                    new org.bson.Document("recent.4", new org.bson.Document("$lte", now - 10000))));
    var recent =
        new org.bson.Document("$each", List.of(now)).append("$sort", -1).append("$slice", 5);
    try {
      quota.updateOne(
          filter,
          new org.bson.Document("$push", new org.bson.Document("recent", recent)),
          new com.mongodb.client.model.UpdateOptions().upsert(true));
    } catch (com.mongodb.MongoWriteException ex) {
      if (ex.getCode() != 11000) throw ex;
      throw new ResponseStatusException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS);
    }
    Message msg =
        store.db.insert(new Message(null, uid, jwt.getClaimAsString("name"), body, now, verdict));
    hub.send(Map.of("type", "chat", "message", msg));
    return msg;
  }
}
