# Five-minute judging demo

1. Open the match centre in two tabs. Identify the score, current over, active batters and live connection. Show both tabs updating, then inspect Scorecard.
2. Register a fan. Choose a prediction for the displayed innings and over. The first delivery, including an extra, closes that over. Wait for its last legal ball and inspect the leaderboard. Correct picks earn ten points.
3. Send a cheer and show it in the second tab. Ask “Who is the top scorer?” and compare the answer with Scorecard. Point out the source label. Voice dictation fills the question on supported browsers.
4. In browser developer tools take one tab offline, watch the other advance, then reconnect. Compare network WebSocket frame sequences. A reload after a successful production visit should retain the last score. Check that the connection is live before treating it as current.
5. In a separate browser profile log in as the bootstrap admin. Pause, step once, then resume. Never leave the judged match paused.

## How do fans catch up in order?

Think of each delivery as a numbered receipt. Suppose a fan last saw 42 and returns when the server is at 47. Hub registers the fan and records 47 under the simulation lock. It reads 43 through 47 from Mongo. If 48 arrives meanwhile, it waits in that fan's queue. One writer sends the saved events and then 48. The React hook ignores numbers already seen. If 49 is missing it asks again from 48. See realtime/Hub.java, matches/Store.java and frontend/src/hooks/useLive.js.

## How do we keep the AI factual?

Java owns the arithmetic. For 60 runs in 48 legal balls the rate is 60 × 6 / 48 = 7.5. Groq can select the rate line, but its own numbers are discarded. Invalid output, a missing key or a timeout gives a labeled fallback. The model can choose the wrong topic. We can verify the numbers independently against the scorecard. Open ai/Facts.java and ai/Groq.java.

## What breaks at 100,000 fans?

At one event per 2.5 seconds, a single instance must deliver about 40,000 copies per second. At an illustrative 4 KB each that is roughly 160 MB/s before TLS, chat and replay. Memory for slow clients, file descriptors, network bandwidth and reconnect reads become major constraints. Current tests cover 50 clients locally.

Keep one elected scoring writer. Publish compact ordered deltas to a durable stream. Distribute WebSocket connections across gateways that subscribe to the stream and recover gaps from storage. Cache recent replay pages, rate-limit reconnects with jitter, and send full snapshots only at join or periodic checkpoints. Move moderation and leaderboards into bounded workers and use distributed atomic rate limits. Track event age, dropped connections, queue depth and database latency under regional load. Redis fan-out is future work.

