package live.realtime;

import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import org.bson.Document;
import org.bson.types.Binary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.crypto.encrypt.Encryptors;
import org.springframework.security.crypto.keygen.KeyGenerators;

/** Create once with insert-only semantics. Never replace an unreadable identity. */
final class PushIdentity {
  static ECKey load(MongoTemplate db, String secret) throws Exception {
    if (secret.length() < 32) throw new IllegalArgumentException("Insufficient push protection");
    var keys = db.getCollection("push_identity");
    var id = new Document("_id", "vapid-1");
    var record = keys.find(id).first();
    if (record == null) {
      if (db.getCollection("wicket_subscriptions").find().projection(new Document("_id", 1)).first()
          != null)
        throw new IllegalStateException("Existing subscriptions require the original VAPID key");
      String salt = HexFormat.of().formatHex(KeyGenerators.secureRandom(16).generateKey());
      var pair = new ECKeyGenerator(Curve.P_256).generate();
      var bytes = pair.toJSONString().getBytes(StandardCharsets.UTF_8);
      var encrypted = Encryptors.stronger(secret, salt).encrypt(bytes);
      try {
        keys.insertOne(
            new Document(id).append("salt", salt).append("sealed", new Binary(encrypted)));
      } catch (com.mongodb.MongoWriteException ex) {
        if (ex.getCode() != 11000) throw ex;
      }
      record = keys.find(id).first();
    }
    var clear =
        Encryptors.stronger(secret, record.getString("salt"))
            .decrypt(record.get("sealed", Binary.class).getData());
    return ECKey.parse(new String(clear, StandardCharsets.UTF_8));
  }
}
