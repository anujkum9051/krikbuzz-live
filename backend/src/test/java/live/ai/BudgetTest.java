package live.ai;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class BudgetTest {
  @Test
  void reserveSummary() {
    var b = new Budget(10, 100);
    for (int i = 0; i < 3; i++) assertTrue(b.takeFor(i, "Compose"));
    assertFalse(b.takeFor(4, "Compose"));
    assertTrue(b.takeFor(5, "Build an innings recap"));
    assertTrue(b.takeFor(6, "Classify"));
  }

  @Test
  void reserve() {
    var b = new Budget(2, 4);
    assertTrue(b.take(0, true));
    assertFalse(b.take(1, true));
    assertTrue(b.take(2, false));
    assertFalse(b.take(10, false));
    assertTrue(b.take(60001, true));
    assertFalse(b.take(120020, true));
    assertTrue(b.take(120021, false));
    assertFalse(b.take(130000, false));
    assertTrue(b.take(86400000, false));
  }

  @Test
  void waitBeforeRetry() {
    var b = new Budget(10, 100);
    b.throttle(0, "80");
    b.throttle(5, "bad");
    assertFalse(b.take(79999, false));
    assertTrue(b.take(80000, false));
  }
}
