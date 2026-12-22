package live.ai;

import java.util.*;
import live.matches.Game;

public class Facts {
  public static Map<String, String> lines(Game g) {
    var map = new LinkedHashMap<String, String>();
    for (var f : List.of(g.first, g.second)) {
      if (f == g.second && g.innings == 1) break;
      String key = f == g.first ? "first" : "second", prefix = f.team + " • ";
      map.put(
          key + "Score",
          prefix
              + f.runs
              + "/"
              + f.wickets
              + " after "
              + f.legal
              + " legal balls, "
              + f.extras
              + " extras.");
      map.put(key + "Rate", prefix + "run rate " + f.rate() + ".");
      int best = f.players.stream().mapToInt(p -> p.runs).max().orElse(0);
      var names = f.players.stream().filter(p -> p.runs == best).map(p -> p.name).toList();
      map.put(
          key + "Top",
          prefix
              + (best == 0
                  ? "No batter has scored."
                  : "Top scorer(s) " + String.join(", ", names) + " with " + best + "."));
      map.put(
          key + "Boundary",
          prefix
              + f.players.stream().mapToInt(p -> p.fours).sum()
              + " fours and "
              + f.players.stream().mapToInt(p -> p.sixes).sum()
              + " sixes.");
      var bowling = f == g.first ? g.second : g.first;
      map.put(
          key + "Wickets",
          prefix
              + f.wickets
              + " wickets lost. "
              + String.join(
                  " ",
                  bowling.players.stream()
                      .filter(p -> p.wickets > 0)
                      .map(p -> p.name + " took " + p.wickets + ".")
                      .toList()));
    }
    map.put(
        "chase",
        !g.result.isBlank()
            ? g.result
            : g.target == 0
                ? "No target yet."
                : g.second.team
                    + " need "
                    + (g.target - g.second.runs)
                    + " from "
                    + (120 - g.second.legal)
                    + " balls. Target "
                    + g.target
                    + ".");
    return map;
  }

  public static String fallback(String q, Map<String, String> m) {
    String key =
        q.matches(".*(need|requir|target|chase|won).*")
            ? "chase"
            : q.contains("rate")
                ? "Rate"
                : q.matches(".*(top|highest|most runs).*")
                    ? "Top"
                    : q.matches(".*(bound|four|six).*")
                        ? "Boundary"
                        : q.matches(".*(wicket|bowl).*") ? "Wickets" : "Score";
    return String.join(
        " ",
        m.entrySet().stream()
            .filter(e -> e.getKey().endsWith(key))
            .map(Map.Entry::getValue)
            .toList());
  }
}
