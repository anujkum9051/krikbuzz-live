package live.matches;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("balls")
public record Ball(
    @Id long seq,
    String type,
    String matchId,
    long cycle,
    int innings,
    int over,
    String label,
    String outcome,
    String batter,
    String bowler,
    int runs,
    long timestamp,
    String commentary,
    String source,
    Game state) {}
