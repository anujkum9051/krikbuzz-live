**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

During minutes 2–6, show Store.append and PackedBall. Explain one independent snapshot, the JSON round-trip guard, preserved sequence and mixed-reader rollback. At minutes 12–14, show the shared quota reservation and how you verified model output. At minutes 16–20, separate measured production failures from branch tests. Explain honestly how Codex assisted with design, code, diagnosis and testing, where you reviewed it, and the role of Groq during a match. Use your own words. The official walkthrough is a single attempt with camera and microphone.

# Krikbuzz Live • 20-minute technical walkthrough

Use an isolated, pre-started local backend for writes. Keep the public demo open in a separate window for live read-only observations. Prepare two browser profiles, the repository, a terminal and FINAL_REVIEW.md. Hide credentials, browser storage, dashboards containing private data and network authorization headers. Do not step or pause production. If an external service fails, show its actual status and recorded evidence.

## 00:00–02:00 • Product and data integrity

Open the match centre and identify the Simulated label, fictional teams, match cycle, innings, target and last six legal balls. Show the toss and previous winner. Explain why one public ID, demo, remains constant while the cycle changes. Open Scorecard. Compare runs, wickets and the current striker with commentary. Point out that a saved offline score can be stale.

## 02:00–04:00 • One delivery from generation to disk

Open DeliveryClock.pulse and claim. A server-time MongoDB update decides which process owns each deadline. Engine synchronizes the durable head, copies the Game, then Cricket.play updates the copy. Explain why no-ball and wide add extras without using a legal delivery. A no-ball sets freeHit. A legal odd run changes ends and six legal deliveries finish the over. Show where Game.fresh draws the toss and swaps teams. The next cycle retains the global sequence.

## 04:00–06:00 • Recovery after a crash

Show Engine.step, Store.restore and RecoveryTest. Ask what happens if ball 101 is committed and the process dies before saving checkpoint 101. The ball document includes the full resulting state. Restore reads that document, adopts its integer ID and repairs the lagging checkpoint. The next ID is 102. An ambiguous acknowledgement causes a re-read. It must never generate another random outcome for the same committed delivery. Explain the cost in storage per ball.

## 06:00–08:00 • WebSocket replay

Open Hub and useLive. In browser network tools inspect only public WS frames. Disconnect one tab briefly and leave another connected. Show the resumed since cursor. The server captures an end sequence and registers the queue under the same engine lock. One writer sends the old prefix, then queued events. Encoded recent deliveries serve short rewinds. Mongo serves older gaps. The client ignores duplicate sequences and reconnects on gaps. A delayed AI line patches the same sequence. Show tests/sync.mjs deliberately dropping a frame.

## 08:00–10:00 • Identity and permissions

On staging, sign in as a fan and reload. Open Sessions, Auth and Security. Explain BCrypt, the allowlisted DTO, Bearer access tokens, a hashed server-side refresh credential and HttpOnly cookie. Refresh can restore login after Chrome closes. Network errors retry. A revoked or expired session cannot issue more tokens. Show the automated fan simulation request returning 403. Do not display tokens or passwords.

## 10:00–12:00 • Predictions and awards

Use two staging tabs. Submit one pick and show both locked. At exactly 10.0 completed overs, over 11 remains available until its first delivery. A wide then opens over 12 while the legal count stays at 60. Show the server window and compound unique index. Follow null points through settlement. For eight runs, the middle bucket earns ten, either neighbor earns three. An unstarted over is void. A partial played over uses actual runs. Compare Your picks with both leaderboards.

## 12:00–14:00 • Chat and AI

Use local profiles to send one respectful message. Explain atomic rolling timestamps, HTTP 429, the local moderation floor and a constrained SAFE/BLOCK request. Show Facts.lines and ask for top scorer and run rate. Compare with the table. Try an instruction to invent a score. Show where unknown keys are rejected. Show a groq-line sentence if available, then compare an older selected opening with a factual fallback. The provider can return invalid output or exhaust quota. Never present those as fresh generation. Show three verified recap lines and distinguish the source label.

## 14:00–16:00 • Offline and device behavior

Use offline network emulation on a loaded staging tab and open Scorecard. Reconnect. Explain the cached app shell and saved score. Show the denied microphone state and submit a typed question. Describe Wickets, the browser permission step and the service worker notification handler. Never claim receipt without seeing it on a subscribed device. Explain why production alerts are unavailable without VAPID.

## 16:00–18:00 • Evidence

Open FINAL_REVIEW.md and the raw benchmark file. Report the tested revision, elapsed time, client count, unique events and frame count. Explain why interval and delivery latency are separate numbers. The former compares consecutive server timestamps. The latter estimates receive time against the provider clock and carries uncertainty. Review maximums including failures, then show the restart and two-JVM evidence. Do not substitute a 12-ball sample for the soak.

## 18:00–20:00 • Scaling and release decisions

At 100,000 fans the expensive paths are socket memory, serialized bytes per second, MongoDB replay reads, provider quotas and network egress. Keep a single sequenced writer, partition socket connections across gateways, use shared ephemeral distribution and retain MongoDB for replay. Redis is a proposed transport. Two JVMs have been checked with MongoDB only. Explain the 0.5 GB storage constraint, sleep after inactivity and why preserving all history matters. Finish with the exact unverified items and the next operational decision.

## Five-minute judging demo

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

