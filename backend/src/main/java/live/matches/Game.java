package live.matches;

import java.util.*;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("matches")
public class Game {
  public String id = "demo", result = "";
  public long seq, cycle = 1;
  public int innings = 1, target;
  public boolean paused;
  public Frame first = new Frame(), second = new Frame();

  public Frame current() {
    return innings == 1 ? first : second;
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
