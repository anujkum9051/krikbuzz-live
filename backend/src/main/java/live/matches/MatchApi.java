package live.matches;

import java.util.*;
import live.simulation.Engine;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class MatchApi {
  final Engine engine;
  final Store store;

  public MatchApi(Engine e, Store s) {
    engine = e;
    store = s;
  }

  @GetMapping("/health")
  Object health() {
    return Map.of("status", "ok", "seq", engine.game.seq);
  }

  @GetMapping("/matches")
  Object matches() {
    return Map.of("matches", List.of(engine.game));
  }

  @GetMapping("/matches/demo/balls")
  Object balls(@RequestParam(defaultValue = "0") long since) {
    long end = engine.game.seq;
    return Map.of("balls", store.page(Math.max(0, since), end), "latest", end);
  }

  record Command(String action) {}

  @PostMapping("/matches/demo/simulate")
  Object simulate(@RequestBody(required = false) Command cmd) {
    return engine.control(cmd == null || cmd.action == null ? "step" : cmd.action);
  }
}
