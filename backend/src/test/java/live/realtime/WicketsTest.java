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
