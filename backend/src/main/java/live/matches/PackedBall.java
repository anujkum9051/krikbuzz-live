package live.matches;

import java.io.*;
import java.util.*;
import java.util.zip.CRC32;
import org.bson.Document;
import org.bson.types.Binary;

/** An independent post-delivery snapshot. No random draws or prior reads on replay. */
final class PackedBall {
  private static final List<String> CODES = List.of("0", "1", "2", "3", "4", "6", "W", "Wd", "Nb");
  private static final Game ROSTER = Game.rosterV1();

  // The previous result repeats on every delivery. Encode only exact known phrases.
  private static final java.util.regex.Pattern WIN =
      java.util.regex.Pattern.compile(
          "(Mumbai Tide|Delhi Falcons) won by ([1-9][0-9]{0,6}) (runs|wickets)");

  static Document encode(Ball b) {
    try {
      var g = b.state();
      var buf = new ByteArrayOutputStream(160);
      var w = new DataOutputStream(buf);
      w.writeLong(b.timestamp());
      int flags =
          (g.first.team.equals(ROSTER.first.team) ? 1 : 0)
              | (g.paused ? 2 : 0)
              | (g.previousResult != null ? 4 : 0)
              | (!g.result.isEmpty() ? 8 : 0)
              | (g.first.team.equals(g.tossWinner) ? 16 : 0)
              | ("bat".equals(g.decision) ? 32 : 0);
      var win = WIN.matcher(Objects.toString(g.previousResult, ""));
      boolean known = win.matches();
      w.writeByte(flags | (known ? 64 : 0));
      if (known) {
        put(
            w,
            Integer.parseInt(win.group(2)) * 4
                + (win.group(1).equals(ROSTER.second.team) ? 2 : 0)
                + (win.group(3).equals("runs") ? 1 : 0));
      } else if (g.previousResult != null) w.writeUTF(g.previousResult);
      if (!g.result.isEmpty()) w.writeUTF(g.result);
      put(w, g.target);
      for (var f : List.of(g.first, g.second)) {
        for (int v :
            new int[] {f.runs, f.wickets, f.legal, f.extras, f.striker, f.partner, f.overRuns})
          put(w, v);
        w.writeByte((f.done ? 1 : 0) | (f.freeHit ? 2 : 0));
        put(w, f.over.size());
        for (var code : f.over) put(w, CODES.indexOf(code));
        for (var p : f.players) {
          int[] stats = {p.runs, p.balls, p.fours, p.sixes, p.conceded, p.legal, p.wickets};
          int mask = p.out ? 128 : 0;
          for (int i = 0; i < 7; i++) if (stats[i] != 0) mask |= 1 << i;
          w.writeByte(mask);
          for (int n : stats) if (n != 0) put(w, n);
        }
      }
      put(w, index(g.current(), b.batter()));
      put(w, index(g.innings == 1 ? g.second : g.first, b.bowler()));
      put(w, b.runs());
      var crc = new CRC32();
      crc.update(buf.toByteArray());
      w.writeInt((int) crc.getValue());
      var row =
          new Document("_id", b.seq())
              .append("cycle", b.cycle())
              .append("innings", b.innings())
              .append("over", b.over())
              .append("source", b.source())
              .append("v1", new Binary(buf.toByteArray()));
      if (!b.commentary().equals(fallback(b.outcome(), b.runs(), b.batter(), b.bowler())))
        row.append("commentary", b.commentary());
      return row;
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }

  private static int index(Game.Frame f, String name) {
    for (int i = 0; i < f.players.size(); i++) if (f.players.get(i).name.equals(name)) return i;
    throw new IllegalArgumentException("Unknown participant");
  }

  private static void put(DataOutputStream w, int n) throws IOException {
    if (n < 0) throw new IllegalArgumentException("Unsupported counter or event");
    while (n >= 128) {
      w.writeByte(n | 128);
      n >>>= 7;
    }
    w.writeByte(n);
  }

  private static int get(DataInputStream r) throws IOException {
    int n = 0;
    for (int shift = 0; shift <= 28; shift += 7) {
      int x = r.readUnsignedByte();
      if (shift == 28 && x > 7) throw new IOException("Counter overflow");
      n |= (x & 127) << shift;
      if (x < 128) return n;
    }
    throw new IOException("Invalid counter");
  }

  private static int stat(DataInputStream r, int mask, int flag) throws IOException {
    return (mask & flag) != 0 ? get(r) : 0;
  }

  static Ball decode(Document row) {
    try {
      byte[] bytes = row.get("v1", Binary.class).getData();
      var crc = new CRC32();
      crc.update(bytes, 0, bytes.length - 4);
      var r = new DataInputStream(new ByteArrayInputStream(bytes));
      long ts = r.readLong();
      int flags = r.readUnsignedByte();
      var g = Game.rosterV1();
      if ((flags & 1) == 0) {
        var t = g.first;
        g.first = g.second;
        g.second = t;
      }
      g.seq = row.getLong("_id");
      g.cycle = row.getLong("cycle");
      g.innings = row.getInteger("innings");
      g.paused = (flags & 2) != 0;
      if ((flags & 64) != 0) {
        int win = get(r);
        g.previousResult =
            ((win & 2) == 0 ? ROSTER.first.team : ROSTER.second.team)
                + " won by "
                + (win >>> 2)
                + ((win & 1) == 1 ? " runs" : " wickets");
      } else if ((flags & 4) != 0) g.previousResult = r.readUTF();
      if ((flags & 8) != 0) g.result = r.readUTF();
      g.tossWinner = (flags & 16) != 0 ? g.first.team : g.second.team;
      g.decision = (flags & 32) != 0 ? "bat" : "bowl";
      g.target = get(r);
      for (var f : List.of(g.first, g.second)) {
        f.runs = get(r);
        f.wickets = get(r);
        f.legal = get(r);
        f.extras = get(r);
        f.striker = get(r);
        f.partner = get(r);
        f.overRuns = get(r);
        int st = r.readUnsignedByte();
        f.done = (st & 1) != 0;
        f.freeHit = (st & 2) != 0;
        int size = get(r);
        for (int i = 0; i < size; i++) f.over.add(CODES.get(get(r)));
        for (var p : f.players) {
          int m = r.readUnsignedByte();
          p.out = (m & 128) != 0;
          p.runs = stat(r, m, 1);
          p.balls = stat(r, m, 2);
          p.fours = stat(r, m, 4);
          p.sixes = stat(r, m, 8);
          p.conceded = stat(r, m, 16);
          p.legal = stat(r, m, 32);
          p.wickets = stat(r, m, 64);
        }
      }
      var bat = g.current().players.get(get(r)).name;
      var bowl = (g.innings == 1 ? g.second : g.first).players.get(get(r)).name;
      int runs = get(r);
      if (r.readInt() != (int) crc.getValue() || r.available() != 0)
        throw new IOException("Invalid snapshot checksum");
      int over = row.getInteger("over");
      String code = g.current().over.getLast();
      int legalBefore = g.current().legal - (code.equals("Nb") || code.equals("Wd") ? 0 : 1);
      var label = (over - 1) + "." + (legalBefore % 6 + 1);
      return new Ball(
          g.seq,
          "ball",
          "demo",
          g.cycle,
          g.innings,
          over,
          label,
          code,
          bat,
          bowl,
          runs,
          ts,
          row.get("commentary", fallback(code, runs, bat, bowl)),
          row.getString("source"),
          g);
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }

  private static String fallback(String code, int runs, String bat, String bowl) {
    var phrase =
        switch (code) {
          case "0" -> "dot ball";
          case "W" -> "wicket";
          case "Wd" -> "wide";
          case "Nb" -> "no-ball";
          case "1" -> "one run";
          default -> runs + " runs";
        };
    return bowl + " to " + bat + " \u2014 " + phrase + ".";
  }
}
