package live.matches;

import java.util.*;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("matches")
public class Game {
  public String id = "demo", result = "";
  public String tossWinner, decision, previousResult;
  public long seq, cycle = 1;
  public int innings = 1, target;
  public boolean paused;
  public Frame first = new Frame(), second = new Frame();

  public Frame current() {
    return innings == 1 ? first : second;
  }

  public record Window(long cycle, int innings, int over) {}

  // Derived on every HTTP/WS serialization, including replay of existing snapshots.
  @com.fasterxml.jackson.annotation.JsonProperty(
      value = "predictionWindow",
      access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
  public Window predictionWindow() {
    var f = current();
    if (!result.isEmpty()) return null;
    if (f.done) return innings == 1 ? new Window(cycle, 2, 1) : null;
    // At a multiple of six the previous over remains in the scorecard until
    // the new over starts. A leading extra starts it without changing legal.
    boolean started =
        f.legal % 6 != 0 || (!f.over.isEmpty() && Set.of("Wd", "Nb").contains(f.over.getLast()));
    int over = f.legal / 6 + (started ? 2 : 1);
    return over <= 20 ? new Window(cycle, innings, over) : null;
  }

  public static class Player {
    public String name;
    public int runs, balls, fours, sixes, conceded, legal, wickets;
    public boolean out;
  }

  public static class Frame {
    public String team;
    public int runs, wickets, legal, extras, striker, partner = 1, overRuns;
    public boolean freeHit, done;
    public List<String> over = new ArrayList<>();
    public List<Player> players = new ArrayList<>();

    public double rate() {
      return legal == 0 ? 0 : Math.round(600.0 * runs / legal) / 100.0;
    }

    public void swap() {
      int t = striker;
      striker = partner;
      partner = t;
    }
  }

  public static Game fresh() {
    Game g = rosterV1();
    var rng = java.util.concurrent.ThreadLocalRandom.current();
    boolean home = rng.nextBoolean(), bat = rng.nextBoolean();
    g.tossWinner = home ? g.first.team : g.second.team;
    g.decision = bat ? "bat" : "bowl";
    if (home != bat) {
      Frame tmp = g.first;
      g.first = g.second;
      g.second = tmp;
    }
    return g;
  }

  // Persistent dictionary. Never edit this roster in place. Add a new codec version.
  static Game rosterV1() {
    Game g = new Game();
    g.first.team = "Mumbai Tide";
    g.second.team = "Delhi Falcons";
    for (var f : List.of(g.first, g.second)) {
      for (String n :
          (f == g.first
                  ? "A Kale,R Shah,V Patil,D Singh,M Ali,S Yadav,P Desai,N Rao,J Khan,T Kulkarni,K"
                      + " Bose"
                  : "R Mehra,S Kapoor,A Malik,H Jain,V Gill,D Verma,Y Batra,I Roy,B Kumar,F Ahmed,L"
                      + " Sharma")
              .split(",")) {
        var p = new Player();
        p.name = n;
        f.players.add(p);
      }
    }
    return g;
  }
}
