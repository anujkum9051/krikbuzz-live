package live.ai;

import static org.junit.jupiter.api.Assertions.*;

import com.mongodb.client.MongoClients;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.data.mongodb.core.MongoTemplate;

class SharedBudgetTest {
  @Test
  @EnabledIfSystemProperty(named = "recovery.mongoPort", matches = "[0-9]+")
  void restartedAndConcurrentWorkersShareQuota() throws Exception {
    try (var c =
        MongoClients.create("mongodb://127.0.0.1:" + System.getProperty("recovery.mongoPort"))) {
      var db =
          new MongoTemplate(c, "quota_" + java.util.UUID.randomUUID().toString().replace("-", ""));
      var a = new Budget(10, 6, db);
      var b = new Budget(10, 6, db);
      assertTrue(a.takeFor(1, "Compose"));
      assertTrue(b.takeFor(2, "Compose"));
      assertFalse(new Budget(10, 6, db).takeFor(3, "Compose"));
      assertTrue(a.takeFor(4, "Build an innings"));
      a.throttle(5, "120");
      assertFalse(b.takeFor(100, "Answer"));
      try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
        var tasks = new java.util.ArrayList<java.util.concurrent.Future<Boolean>>();
        for (int i = 0; i < 8; i++) {
          var current = i % 2 == 0 ? a : b;
          tasks.add(pool.submit(() -> current.takeFor(120006, "Answer")));
        }
        int yes = 0;
        for (var t : tasks) if (t.get()) yes++;
        assertEquals(3, yes);
      }
      assertTrue(new Budget(10, 6, db).takeFor(86400003, "Compose"));
    }
  }
}
