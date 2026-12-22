package live.matches;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("balls")
@org.springframework.data.mongodb.core.index.CompoundIndex(
    def = "{'cycle':1,'innings':1,'over':1,'_id':-1}")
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
