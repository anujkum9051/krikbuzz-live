package live.simulation;

import java.util.concurrent.ThreadLocalRandom;
import live.matches.*;

public class Cricket {
  public static String draw() {
    int x = ThreadLocalRandom.current().nextInt(100);
    return x < 31
        ? "0"
        : x < 65
            ? "1"
            : x < 74
                ? "2"
                : x < 75 ? "3" : x < 86 ? "4" : x < 92 ? "6" : x < 97 ? "W" : x < 99 ? "Wd" : "Nb";
  }

  public static Ball play(Game g, String code) {
    var f = g.current();
    if (f.done) throw new IllegalStateException();
    int over = f.legal / 6 + 1;
    if (f.legal % 6 == 0 && !f.over.isEmpty() && legal(f.over.getLast())) {
      f.over.clear();
      f.overRuns = 0;
    }
    var bat = f.players.get(f.striker);
    var bowl = (g.innings == 1 ? g.second : g.first).players.get(6 + (over - 1) % 5);
    if (f.freeHit && code.equals("W")) code = "0";
    boolean wicket = code.equals("W"), valid = legal(code);
    int runs = valid ? (wicket ? 0 : Integer.parseInt(code)) : 1;
    String label = (over - 1) + "." + (f.legal % 6 + 1);
    f.over.add(code);
    f.overRuns += runs;
    f.runs += runs;
    bowl.conceded += runs;
    if (valid) {
      f.legal++;
      bowl.legal++;
      bat.balls++;
      f.freeHit = false;
      if (wicket) {
        bat.out = true;
        bowl.wickets++;
        f.wickets++;
        if (f.wickets < 10) f.striker = f.wickets + 1;
      } else {
        bat.runs += runs;
        if (runs == 4) bat.fours++;
        if (runs == 6) bat.sixes++;
        if (runs % 2 == 1) f.swap();
      }
      if (f.legal % 6 == 0) f.swap();
    } else {
      f.extras++;
      if (code.equals("Nb")) f.freeHit = true;
    }
    f.done = f.wickets == 10 || f.legal == 120 || (g.innings == 2 && f.runs >= g.target);
    if (f.done) {
      if (g.innings == 1) g.target = f.runs + 1;
      else
        g.result =
            f.runs >= g.target
                ? f.team + " won by " + (10 - f.wickets) + " wickets"
                : f.runs == g.target - 1
                    ? "Match tied"
                    : g.first.team + " won by " + (g.target - 1 - f.runs) + " runs";
    }
    String phrase =
        switch (code) {
          case "0" -> "dot ball";
          case "W" -> "wicket";
          case "Wd" -> "wide";
          case "Nb" -> "no-ball";
          case "1" -> "one run";
          default -> runs + " runs";
        };
    return new Ball(
        ++g.seq,
        "ball",
        "demo",
        g.cycle,
        g.innings,
        over,
        label,
        code,
        bat.name,
        bowl.name,
        runs,
        System.currentTimeMillis(),
        bowl.name + " to " + bat.name + " — " + phrase + ".",
        "fallback",
        g);
  }

  public static boolean legal(String s) {
    return !s.equals("Nb") && !s.equals("Wd");
  }
}
