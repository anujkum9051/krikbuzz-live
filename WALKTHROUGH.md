# Five-minute judging demo

1. Open the match centre in two tabs. Identify the score, current over, active batters and live connection. Show both tabs updating, then inspect Scorecard.
2. Register a fan. Choose a prediction for the displayed innings and over. The first delivery, including an extra, closes that over. Wait for its last legal ball and inspect the leaderboard. Correct picks earn ten points, neighboring buckets earn three and the opposite extreme earns zero. Show Your picks on a second device.
3. Send a cheer and show it in the second tab. Ask “Who is the top scorer?” and compare the answer with Scorecard. Point out the source label. Voice dictation fills the question on supported browsers.
4. In browser developer tools take one tab offline, watch the other advance, then reconnect. Compare network WebSocket frame sequences. A reload after a successful production visit should retain the last score. Check that the connection is live before treating it as current.
5. On an isolated server only, in a separate browser profile log in as the bootstrap admin. Pause, step once, then resume. Never leave the judged match paused.

## Which files should I show?

- Start in simulation/DeliveryClock.java and simulation/Engine.java. The Mongo clock decides who may tick. Cricket.play updates a copy. An acknowledged ball includes its full post-delivery snapshot. Checkpoint repair cannot invent a second outcome.
- Open matches/Game.java for the toss and predictionWindow. At 10.0 the next choice is 11. After a wide at 10.0 it is 12, even though legal balls still show 60.
- Open predictions/Picks.java. The unique key prevents two picks and points must still be null before settlement. Show the 10/3/0 tests in PredictionTest.
- In auth/Sessions.java the database retains a digest, never the raw cookie. A live session is checked on protected requests. services/api.js refreshes once on unauthorized responses. Network outages retry without erasing the current session.
- Run tests/isolated.mjs for the two-process demonstration. Only the durable ball stream was tested across instances. Redis is a future option for ephemeral events.

## How do fans catch up in order?

Think of each delivery as a numbered receipt. Suppose a fan last saw 42 and returns when the server is at 47. Hub registers the fan and records 47 under the simulation lock. It reads 43 through 47 from Mongo. If 48 arrives meanwhile, it waits in that fan's queue. One writer sends the saved events and then 48. The React hook ignores numbers already seen. If 49 is missing it asks again from 48. See realtime/Hub.java, matches/Store.java and frontend/src/hooks/useLive.js.

## How do we keep the AI factual?

Java owns the arithmetic. For 60 runs in 48 legal balls the rate is 60 × 6 / 48 = 7.5. Groq can select the rate line, but its own numbers are discarded. Invalid output, a missing key or a timeout gives a labeled fallback. The model can choose the wrong topic. We can verify the numbers independently against the scorecard. Open ai/Facts.java and ai/Groq.java.

## What breaks at 100,000 fans?

At one event per 2.5 seconds, a single instance must deliver about 40,000 copies per second. At an illustrative 4 KB each that is roughly 160 MB/s before TLS, chat and replay. Memory for slow clients, file descriptors, network bandwidth and reconnect reads become major constraints. Current tests cover 50 clients locally.

Keep one elected scoring writer. Publish compact ordered deltas to a durable stream. Distribute WebSocket connections across gateways that subscribe to the stream and recover gaps from storage. Cache recent replay pages, rate-limit reconnects with jitter, and send full snapshots only at join or periodic checkpoints. Move moderation and leaderboards into bounded workers and use distributed atomic rate limits. Track event age, dropped connections, queue depth and database latency under regional load. Redis fan-out is future work.



## Extra demonstrations after the audit

- For an actual ordering proof, open backend/src/test/java/live/realtime/ReplayTest.java. It pauses the first replay query, injects two live balls and verifies the writer emits nothing until replay is released. It then checks 1, 2, 3 in order.
- Open backend/src/test/java/live/ai/GroundingTest.java. The fake completion is intentionally invalid and contains 999999. The answer falls back to Java facts. Explain that this proves output handling only. Demonstrate a real Groq label separately when a test key is available.
- Show the limits in Budget.java. Explain why a 24-ball-per-minute simulation exceeds a provider allowance of ten requests per minute. The fan still receives the factual line immediately.
- On a configured HTTPS deployment, sign in, enable wicket alerts and allow the browser prompt. Wait for an actual wicket. Tap the notification to return to the match. Disable alerts after the demo. Without sender credentials and permission describe it as an unverified integration.
- For the restart demo use a dedicated test database. Run tests/restart.mjs with MONGO_PORT set to the local Mongo port. The test compares the snapshot and latest persisted ball across two Java processes. Do not interrupt the competition server.

