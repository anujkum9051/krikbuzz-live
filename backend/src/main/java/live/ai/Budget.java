package live.ai;

import java.util.ArrayDeque;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class Budget {
  private final int rpm, rpd;
  private final ArrayDeque<Long> day = new ArrayDeque<>(),
      minute = new ArrayDeque<>(),
      automatic = new ArrayDeque<>();
  private long retry;

  public Budget(@Value("${GROQ_RPM:10}") int rpm, @Value("${GROQ_RPD:100}") int rpd) {
    this.rpm = rpm;
    this.rpd = rpd;
  }

  synchronized boolean take(long now, boolean background) {
    if (now < retry) return false;
    expire(day, now - 86400000);
    expire(minute, now - 60000);
    expire(automatic, now - 86400000);
    if (day.size() >= rpd
        || minute.size() >= rpm
        || background
            && (automatic.size() >= Math.max(1, rpd / 2)
                || automatic.stream().filter(t -> t > now - 60000).count() >= Math.max(1, rpm / 2)))
      return false;
    day.add(now);
    minute.add(now);
    if (background) automatic.add(now);
    return true;
  }

  private void expire(ArrayDeque<Long> q, long limit) {
    while (!q.isEmpty() && q.peek() <= limit) q.remove();
  }

  synchronized void throttle(long now, String seconds) {
    long delay = 60;
    try {
      delay = Math.min(86400, Math.max(1, Long.parseLong(seconds)));
    } catch (NumberFormatException ignored) {
    }
    retry = Math.max(retry, now + delay * 1000);
  }
}
