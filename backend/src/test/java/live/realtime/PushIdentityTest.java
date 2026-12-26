package live.realtime;

import static org.junit.jupiter.api.Assertions.*;

import com.mongodb.client.MongoClients;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import java.util.UUID;
import live.matches.Store;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.data.mongodb.core.MongoTemplate;

class PushIdentityTest {
  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void managedPushRestoresAndSignsWithoutStoringClearKey() throws Exception {
    try (var c =
        MongoClients.create("mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var db = new MongoTemplate(c, "push_" + UUID.randomUUID().toString().replace("-", ""));
      var store = new Store(db);
      var secret = UUID.randomUUID().toString();
      var first = new Wickets(store, "", "", true, secret);
      assertFalse(first.config().get("publicKey").isBlank());
      assertTrue(
          new Wickets(store, "", "", true, UUID.randomUUID().toString())
              .config()
              .get("publicKey")
              .isBlank());
      var restarted = new Wickets(store, "", "", true, secret);
      assertEquals(first.config(), restarted.config());
      var stored = db.getCollection("push_identity");
      assertEquals(1, stored.countDocuments());
      assertEquals(java.util.Set.of("_id", "salt", "sealed"), stored.find().first().keySet());
      var request = restarted.request(URI.create("https://fcm.googleapis.com/fcm/send/example"));
      var token =
          SignedJWT.parse(
              request
                  .headers()
                  .firstValue("Authorization")
                  .orElseThrow()
                  .split("t=")[1]
                  .split(",")[0]);
      assertTrue(token.verify(new ECDSAVerifier(PushIdentity.load(db, secret).toPublicJWK())));
      assertEquals("https://github.com/anujkum9051", token.getJWTClaimsSet().getSubject());
    }
  }
}
