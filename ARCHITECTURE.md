# Krikbuzz Live architecture

Krikbuzz is a modular Spring Boot application backed by MongoDB. A React client on Vercel connects directly to the API on Render. The only public match ID is `demo`. A new match increments `cycle`. Delivery sequence numbers continue across innings, match boundaries and restarts.

## Architecture diagram

```mermaid
flowchart TB
  subgraph Browser["Browser · React and Vite"]
    UI["Dashboard, predictions, chat and Ask"]
    Stream["useLive and deliveryStream"]
    SW["Service worker and offline scorecard"]
    Stream --> UI
    SW --> UI
  end
  subgraph Server["Render · Spring Boot 3.5 and Java 21"]
    API["REST controllers and Spring Security"]
    Clock["DeliveryClock"]
    Engine["Engine and Cricket"]
    Store["Store and PackedBall"]
    Hub["Hub and per-socket queues"]
    Picks["Prediction settlement worker"]
    AI["Facts, Groq, Budget and Summaries"]
    Alerts["Wickets and PushIdentity"]
    Clock --> Engine
    API -->|snapshot and admin controls| Engine
    Engine -->|insert first| Store
    Engine -->|committed ball| Hub
    Engine --> Picks
    Engine --> AI
    Engine --> Alerts
    API -->|questions and moderation| AI
    API -->|accepted chat| Hub
    Picks --> Hub
    AI -->|validated patches| Hub
    Hub -->|replay| Store
  end
  UI <-->|HTTPS JSON| API
  Stream <-->|native WSS| Hub
  Store <--> DB[(MongoDB Atlas)]
  Clock -->|claim deadline| DB
  API <--> DB
  Picks <--> DB
  AI <--> DB
  Alerts <--> DB
  AI <-->|optional inference| Groq["Groq API"]
  Hub <-->|optional notifications| Redis["Redis Pub/Sub"]
  Alerts --> Push["Browser push service"]
  Push --> SW
```

The public API paths and access requirements are in the [README](README.md#competition-api-contracts). The diagram shows dependencies. An arrow to a worker represents event dispatch. The simulator does not wait for remote inference or push delivery. Browser REST and WebSocket requests use the configured frontend origin. The service worker can display the last score offline without advancing the match.

## Delivery, recovery and replay

1. [DeliveryClock](backend/src/main/java/live/simulation/DeliveryClock.java) checks deadlines locally and uses an atomic MongoDB update with database time to claim a tick. The default initial delay and interval are 2,750 ms. The previous writer has a short renewal grace period. A late scheduler does not issue a burst of catch-up deliveries.
2. [Engine](backend/src/main/java/live/simulation/Engine.java) synchronizes its head, copies the game and asks [Cricket](backend/src/main/java/live/simulation/Cricket.java) to apply one outcome. Wides and no-balls add extras without consuming a legal delivery. The engine handles innings changes, new tosses and match cycles.
3. [Store](backend/src/main/java/live/matches/Store.java) inserts the delivery and its post-ball state together before publication. The numeric ball ID enforces uniqueness. The engine publishes the event, then checkpoints the match. An ambiguous insert triggers recovery from storage instead of inventing a second outcome. A crash can leave an acknowledged ball ahead of the checkpoint. Recovery reads that snapshot, repairs the sequence and preserves the same-sequence pause state.
4. [Hub](backend/src/main/java/live/realtime/Hub.java) captures the replay boundary and registers the socket queue under the engine lock. A connection replays the exclusive cursor through that boundary in ascending order, using a 128-frame shared cache or MongoDB pages of up to 100. Live events arriving in the meantime wait in the connection's 512-message queue. A virtual thread drains the queue and sends a ping after six idle seconds. Overflow closes the socket so the client can resume from its cursor.
5. [useLive](frontend/src/hooks/useLive.js) fetches a snapshot and recent history. [deliveryStream](frontend/src/hooks/deliveryStream.js) tracks accepted sequences, ignores duplicates and detects gaps. A reconnect resumes after the accepted cursor. Commentary patches replace text by sequence without adding a delivery or changing the score.

For example, a fan disconnected after 104 has a replay boundary of 108. If 109 arrives during replay, the fan receives 105 through 108 first, then 109. Chat and standings have separate HTTP refresh paths. Ball replay does not promise delivery of every transient side event.

## MongoDB data model

References between collections are logical identifiers. The server owns integrity checks and indexes. A delivery and its score form one atomic document. The checkpoint, fan actions and asynchronous jobs are separate writes.

| Collection | Identity, contents and invariants |
|---|---|
| `users` | User ID, unique normalized email, name, BCrypt hash and role. Public signup creates FAN. |
| `fan_sessions` | Digest of the opaque refresh secret as ID, user reference and TTL-indexed expiry. Access validation also checks live session membership. |
| `matches` | Single `demo` checkpoint with cycle, sequence, toss, innings, both team frames, result, target and pause state. The prediction window is derived from the score. |
| `simulation_clock` | One `demo` owner and next eligible database timestamp shared by the schedulers. |
| `balls` | Increasing numeric `_id = seq`, cycle, innings, over and source. A compound index supports over lookup and recovery. Legacy documents include full state. Compact documents store a binary `v1` snapshot and optional literal commentary. |
| `predictions` | One unique tuple of cycle, innings, over and user. Bucket, name, runs, nullable points and void flag support idempotent settlement. Leaderboard rows are aggregated from these records. |
| `chat_messages` | User ID, display name, message, timestamp and moderation verdict. Time and user/time indexes support reads. |
| `chat_windows` | User ID and up to five recent accepted timestamps. Atomic conditional updates enforce the rolling ten-second limit across servers. |
| `innings_summaries` | A cycle and innings identify a recap with three highlights and a source label. |
| `ai_quota` | Shared `groq-v1` ledger with revision, rolling reservation timestamps, background allocations and retry deadline. No prompts or credentials. |
| `wicket_subscriptions` | Device ID, account owner and sensitive push endpoint. The service limits registrations and handles expired endpoints. |
| `push_identity` | Single managed `vapid-1` record with salt and encrypted private key material. Browsers receive only the public key. |

### Compact storage and rollback

[PackedBall](backend/src/main/java/live/matches/PackedBall.java) uses a versioned roster, sparse player statistics, counters and a checksum. Each row decodes independently. Java reconstructs standard fallback wording and preserves custom commentary. Before insertion the writer compares original and decoded JSON and uses the legacy representation on mismatch. The same reader handles both formats. Preserve the v1 roster and decoder if teams or fields change.

The first compact production sequence was **10561**. With 35,673,053 existing data and index bytes, prior index density and a 25 MB allowance for other growth, the 37-day projection left 35.25% free using the local 500-ball mean, or 26.17% using the first ten live balls. Both are estimates. See [capacity calculator](tests/capacity.mjs). Growth, indexes and traffic require monitoring.

The runtime Docker image enables compact writes and managed push. Direct Java defaults both off. To stop compact writes set `KB_COMPACT_WRITES=false` on a dual reader. Emergency reader revision `272b066` accepts both formats. A legacy-only server cannot safely resume after compact inserts. See [release controls](RELEASE.md#production-controls).

## Security and fan actions

- [Auth](backend/src/main/java/live/auth/Auth.java) and [Security](backend/src/main/java/live/security/Security.java) enforce validated signup, BCrypt cost 11 and server-side role checks. Admin bootstrap refuses an existing fan identity. The access token defaults to 15 minutes. A Secure, HttpOnly, partitioned refresh cookie has a 30-day lifetime. Refresh and logout require a custom header. The client retains the tab session during a network failure and retries authentication after a 401. The server revokes the stored session on logout.
- [Picks](backend/src/main/java/live/predictions/Picks.java) checks the latest state under the local engine monitor. At 10.0 overs, over 11 is eligible until the first delivery, including a wide or no-ball. Then the window moves to 12 even while 11 remains unsettled. The last innings can end with no eligible window. A pick must match the server window and an allowed bucket.
- Settlement uses actual over runs including extras. Exact, adjacent and other picks earn 10, 3 and 0 points respectively. A started partial over is scored on actual runs. Unstarted overs are void. Conditional updates only affect pending entries. A startup and periodic recovery pass repairs outstanding picks. Standings sum earned points across cycles.
- [Chat](backend/src/main/java/live/chat/Chat.java) validates and moderates before reserving a rate-limit slot. It broadcasts only after inserting an accepted message. An abusive submission returns 422 and a rate-limit violation returns 429.

## AI and notification boundaries

[Groq](backend/src/main/java/live/ai/Groq.java) uses four workers and a 12-task queue. Commentary flushes at three deliveries, a six-second deadline or an innings end. Only validated model sentences replace fallback text. The server checks sequence, event and role order before substituting names. Ordinary HTTP calls have a 2.8-second timeout and a 3.2-second future deadline. Recaps use 7 and 7.5 seconds. A 256-entry cache excludes commentary. A timed-out future may leave a request in flight.

[Facts](backend/src/main/java/live/ai/Facts.java) computes the figures. Ask and summaries select verified keys. A wrong key can be factually true yet irrelevant. Moderation uses local rules and a constrained provider verdict. [Budget](backend/src/main/java/live/ai/Budget.java) reserves calls atomically across processes and persists cooldowns. Default caps are 10 requests per minute and 100 per rolling day. Background work is limited to half and commentary to roughly one third of the total. Token limits and other clients of the provider account can exhaust capacity sooner.

[Wickets](backend/src/main/java/live/realtime/Wickets.java) sends signed, empty-body Web Push requests asynchronously to allowed endpoints. [PushIdentity](backend/src/main/java/live/realtime/PushIdentity.java) protects a generated key using the configured wrapping secret, falling back to the stable JWT secret. Preserve key access before rotating credentials. An unreadable identity disables managed alerts. The browser must grant permission and the service worker displays a generic wicket notification.

## Technical trade-offs

| Decision | Benefit | Cost and failure mode |
|---|---|---|
| One Spring application with MongoDB coordination | The same code owns simulation, API and fan-out. Deployments can share one clock. | Database round trips and host stalls affect cadence. A process lock does not make admission transactional across servers. |
| Per-delivery snapshot instead of replaying all deltas | Fast restart and direct historical reads with one atomic insert | Repetition costs space. Binary encoding reduces storage but requires a stable decoder and version-aware rollback. |
| Persist before broadcast with bounded queues | Fans can recover durable deliveries without one slow socket blocking everyone | Write latency precedes delivery. Slow clients may reconnect. Full-history reads grow with uptime. |
| Revocable JWT sessions | Logout can invalidate an otherwise unexpired token | Protected requests require a database lookup. Cookie policies affect restoration. |
| Verified AI output and quotas | Scores stay independent of provider availability | Restrictive validation discards some real responses. Free quotas cannot cover every delivery. |
| Optional [Redis relay](backend/src/main/java/live/realtime/RedisFeed.java) | Peers use head hints to reload authoritative balls from MongoDB. Chat, standings, prediction invalidations and commentary can cross processes. | Pub/Sub can lose transient messages. The local two-JVM check used an emulator. Real Redis, TLS, failover and strict multi-instance admission still need verification. |

For a much larger audience, measure socket memory, outbound bandwidth and replay reads before adding more simulator processes. Separate fan-out workers from score generation, share serialized history and verify an authoritative admission boundary for predictions. The measured 50-client run showed ordered recovery but missed strict timing thresholds. It does not establish capacity at 100,000 fans.
