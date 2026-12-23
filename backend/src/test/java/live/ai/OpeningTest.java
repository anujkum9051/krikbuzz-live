package live.ai;

import static org.junit.jupiter.api.Assertions.*;

import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

class OpeningTest {
  @Test
  void rejectsInventedFactsAndReusesOnlyValidatedPhrases() {
    class Stub extends Groq {
      int calls;

      Stub() {
        super(null, null, null, null, new Budget(10, 100));
      }

      @Override
      CompletableFuture<String> call(String system, String data) {
        return CompletableFuture.completedFuture(++calls == 1 ? "Gone!|999 runs" : data);
      }
    }
    var ai = new Stub();
    assertEquals("", ai.opening("Gone!|Wicket!", 1).join());
    assertEquals("Gone!", ai.opening("Gone!|Wicket!", 2).join());
    assertEquals("Wicket!", ai.opening("Gone!|Wicket!", 3).join());
    assertEquals("Boundary!", ai.opening("Boundary!", 4).join());
    assertEquals(3, ai.calls);
  }
}
