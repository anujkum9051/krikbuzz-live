package live.realtime;

import static org.junit.jupiter.api.Assertions.*;

import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jose.jwk.*;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import org.junit.jupiter.api.Test;

class WicketsTest {
  @Test
  @org.junit.jupiter.api.condition.EnabledIfSystemProperty(
      named = "recovery.mongoPort",
      matches = "[0-9]+")
  void isolatedSubscriptionsSurviveServiceRestart() throws Exception {
    try (var client =
        com.mongodb.client.MongoClients.create(
            "mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var db =
          new org.springframework.data.mongodb.core.MongoTemplate(
              client, "wickets_" + java.util.UUID.randomUUID().toString().replace("-", ""));
      var store = new live.matches.Store(db);
      var key = new ECKeyGenerator(Curve.P_256).generate().toJSONString();
      var service = new Wickets(store, key, "mailto:qa@example.test");
      var fan =
          org.springframework.security.oauth2.jwt.Jwt.withTokenValue("test")
              .header("alg", "test")
              .subject("qa")
              .build();
      var choice = new Wickets.Choice("https://fcm.googleapis.com/fcm/send/test", true);
      assertThrows(
          org.springframework.web.server.ResponseStatusException.class,
          () -> service.save(fan, new Wickets.Choice("http://localhost:8080", true)));
      service.save(fan, choice);
      var restarted = new Wickets(store, key, "mailto:qa@example.test");
      restarted.save(fan, choice);
      assertEquals(1, db.findAll(Wickets.Device.class).size());
      restarted.save(fan, new Wickets.Choice(choice.endpoint(), false));
      assertTrue(db.findAll(Wickets.Device.class).isEmpty());
      // This dedicated test database has no simulator. No push is sent.
    }
  }

  @Test
  void signedRequest() throws Exception {
    var key = new ECKeyGenerator(Curve.P_256).generate();
    var service = new Wickets(null, key.toJSONString(), "mailto:qa@example.test");
    String target = "https://fcm.googleapis.com/fcm/send/test";
    assertTrue(Wickets.allowed(target));
    assertFalse(Wickets.allowed("http://localhost/abc"));
    assertFalse(Wickets.allowed("https://example.com/abc"));
    var request = service.request(URI.create(target));
    var jwt =
        SignedJWT.parse(
            request.headers().firstValue("Authorization").orElseThrow().substring(8).split(",")[0]);
    assertTrue(jwt.verify(new ECDSAVerifier(key.toPublicJWK())));
    assertEquals("https://fcm.googleapis.com", jwt.getJWTClaimsSet().getAudience().getFirst());
    assertEquals("60", request.headers().firstValue("TTL").orElseThrow());
  }
}
