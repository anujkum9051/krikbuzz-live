package live.matches;

import java.util.*;
import live.simulation.Engine;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class MatchApi {
  final Engine engine;
  final Store store;

  @org.springframework.beans.factory.annotation.Autowired
  com.fasterxml.jackson.databind.ObjectMapper mapper;

  public MatchApi(Engine e, Store s) {
    engine = e;
    store = s;
  }

  @GetMapping("/health")
  Object health(jakarta.servlet.http.HttpServletResponse response) {
    response.setHeader("X-KB-Time", Long.toString(System.currentTimeMillis()));
    response.setHeader("Cache-Control", "no-store");
    String revision = System.getenv("RENDER_GIT_COMMIT");
    if (revision != null && revision.matches("[0-9a-f]{40}"))
      response.setHeader("X-KB-Revision", revision);
    return Map.of("status", "ok");
  }

  @GetMapping("/matches")
  Object matches() {
    return Map.of("matches", List.of(engine.game));
  }

  @GetMapping("/matches/demo/balls")
  void balls(
      @RequestParam(defaultValue = "0") long since,
      jakarta.servlet.http.HttpServletResponse response)
      throws java.io.IOException {
    long end = engine.game.seq, cursor = Math.max(0, since);
    response.setContentType("application/json");
    try (var out = mapper.getFactory().createGenerator(response.getOutputStream())) {
      out.writeStartObject();
      out.writeArrayFieldStart("balls");
      while (cursor < end) {
        var page = store.page(cursor, end);
        if (page.isEmpty()) throw new java.io.IOException("Replay gap");
        for (var b : page) {
          out.writeObject(b);
          cursor = b.seq();
        }
      }
      out.writeEndArray();
      out.writeNumberField("latest", end);
      out.writeEndObject();
    }
  }

  record Command(String action) {}

  @PostMapping("/matches/demo/simulate")
  Object simulate(@RequestBody(required = false) Command cmd) {
    return engine.control(cmd == null || cmd.action == null ? "step" : cmd.action);
  }
}
