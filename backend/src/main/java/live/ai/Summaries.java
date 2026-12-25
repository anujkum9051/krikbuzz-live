package live.ai;

import java.util.*;
import live.matches.*;
import live.realtime.Hub;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.web.bind.annotation.*;

@RestController
public class Summaries {
  @Document("innings_summaries")
  public record Summary(
      String id, long cycle, int innings, List<String> highlights, String source) {}

  final Store store;
  final Hub hub;
  final Groq ai;

  public Summaries(Store store, Hub hub, Groq ai) {
    this.store = store;
    this.hub = hub;
    this.ai = ai;
  }

  @GetMapping("/api/matches/demo/summaries")
  public List<Summary> list(@RequestParam long cycle) {
    return store.db.find(
        org.springframework.data.mongodb.core.query.Query.query(
            org.springframework.data.mongodb.core.query.Criteria.where("cycle").is(cycle)),
        Summary.class);
  }

  @EventListener
  public void finish(Ball b) {
    if (!b.state().current().done) return;
    String prefix = b.innings() == 1 ? "first" : "second";
    var facts = Facts.lines(b.state());
    facts.keySet().removeIf(k -> !k.startsWith(prefix));
    ai.call(
            "Build an innings recap by ranking exactly three different highlight keys, separated by"
                + " spaces. Select from "
                + facts.keySet()
                + ". Copy the keys exactly, including capitalization. No prose or punctuation.",
            facts.toString())
        .thenAcceptAsync(
            out -> {
              var keys = Arrays.stream(out.strip().split("[\\s,|]+")).distinct().toList();
              boolean ok = keys.size() == 3 && keys.stream().allMatch(facts::containsKey);
              if (!ok) keys = List.of(prefix + "Score", prefix + "Top", prefix + "Boundary");
              Summary summary =
                  store.db.save(
                      new Summary(
                          b.cycle() + "-" + b.innings(),
                          b.cycle(),
                          b.innings(),
                          keys.stream().map(facts::get).toList(),
                          ok ? "groq" : "fallback"));
              hub.send(Map.of("type", "summary", "summary", summary));
            });
  }
}
