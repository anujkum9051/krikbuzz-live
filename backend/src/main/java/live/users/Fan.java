package live.users;

import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("users")
public record Fan(
    String id, @Indexed(unique = true) String email, String name, String hash, String role) {}
