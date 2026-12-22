package live.users;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface Users extends MongoRepository<Fan, String> {
  Fan findByEmail(String email);
}
