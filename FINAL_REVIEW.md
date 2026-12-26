**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

# Krikbuzz Live submission review • 25 December 2026

[Public simulated match](https://krikbuzz-live-sable.vercel.app) · [Backend](https://krikbuzz-live-saka.onrender.com/api/health) · [Source](https://github.com/anujkum9051/krikbuzz-live) · [Demo script](WALKTHROUGH.md)

These IDs follow the supplied brief. No separate official scoring sheet was available. Evidence below is from pre-release testing. See the accompanying submission report for the specific deployed revision and post-release measurements. Public tests only read state and exercise denial paths. All successful writes in automated tests used disposable local databases.

| ID | Implementation and source | Evidence | Production coverage and limits |
|---|---|---|---|
| M1 | Implemented in auth/Auth, Sessions, security/Security | live.mjs, sessions.mjs and isolated.mjs exercised signup, login, role denial, refresh, offline recovery, closed and reopened Chrome profile, short token expiry, JVM restart and logout | Public unauthorized paths checked. Cross-site cookie policy, a full calendar day and real production accounts remain unverified. |
| M2 | Implemented in simulation/Engine, DeliveryClock, Cricket and matches/Store | EngineTest and RecoveryTest plus cycle.mjs and isolated.mjs. 247 deliveries through two innings and a new cycle, recovered state on JVM restart | Public transitions seen. Free service sleep and occasional gaps preclude continuous cadence claims. No forced production restart. |
| M3 | Implemented in realtime/Hub, hooks/deliveryStream and useLive | ReplayTest, live.mjs, fanout.mjs. Local 50 clients, 200 frames, p95 16 ms, max 17 ms. Replay passed | Public baseline below failed strict timing. Browser reconnect also exercised. |
| M4 | Implemented in predictions/Picks and hooks/usePredictions | PredictionTest, RecoveryTest, predictions.mjs and live.mjs. First delivery locks including extras. Concurrent duplicate, pending plus next, private history, three views, automatic settlement and displayed leaderboard checked. 10 exact, 3 adjacent, 0 otherwise | Public reads only. Started partial overs use actual runs including extras. Unplayed overs earn nothing. |
| M5 | Implemented in chat/Chat, Moderator and ai/Groq | live.mjs and browser sessions checked 422, 429 and two-way unique messages. Isolated real provider allowed and blocked chat | No production posts. Local filtering is less comprehensive when the provider fails. |
| M6 | Partial in ai/Groq, Budget and Facts | 26 Java tests overall with no skips. OpeningTest validates out-of-order batch, wrong outcome rejection and every delivery class. Real provider returned three valid lines in one batch and a grounded rate. Other batches included rejection and 429 | Every-ball AI coverage unavailable. Unknown or invalid output stays factual. Questions can select a wrong but real fact. |
| M7 | Implemented in pages/Dashboard, features/Fans, tests/production.mjs | Vite build and responsive browser tests. Offline scorecard and restore checked | Physical devices and assistive technology need user testing. |
| G1 | Implemented in ai/Summaries | cycle.mjs verified two stored recaps. An isolated live recap check received HTTP 200 and three distinct team facts after extending only the recap timeout. The earlier combined run fell back on its recap. No single all-green live-provider run is claimed. AI ranks keys and Java renders verified values | Public provider success not guaranteed. Invalid or unavailable selection yields three labeled local facts. |
| G2 | Implemented in features/Fans and sessions.mjs | Speech callback simulated, permission denial and text input exercised | Real speech transcription needs a device and permission. |
| PWA | Implemented in frontend/public and tests/install.mjs | Live Chrome profile installed via CDP, explicitly selected standalone mode, asserted media query, closed app and relaunched offline into cached scorecard | Desktop Chrome only. Install prompt UX and mobile OS behavior untested. |
| Push | Implemented in realtime/Wickets, WicketAlerts and sw.js | WicketsTest checked signing and persistence, invalid endpoints and unsubscribe | Production public key empty. No handset receipt verified. |
| Redis | Missing | Two independent JVMs observed identical sequences 280–287 via MongoDB. This does not test Redis | No Redis endpoint. Keep one instance. Side events such as chat are process-local. |

Java paths are relative to backend/src/main/java/live. Browser paths are relative to frontend/src. Test scripts live in tests unless otherwise indicated.

## Timing baseline

On 90e1f9a, a 605.010 s public test observed 50 connected clients, 217 deliveries and 10,850 frames, sequences 7628–7844. No missing, duplicate, unordered or erroneous frames. Replay passed. Innings changed at 7637 and a new cycle began at 7755. Interval mean/p95/max was 2785/2798/3470 ms. Two gaps exceeded 3 seconds. Estimated latency mean/p95/max was 404.1/422/1176.5 ms with ±140 ms clock uncertainty. 48 estimates exceeded one second. Strict compliance failed.

## Capacity decisions before January 31

- One observed health request took 48.3 s after inactivity. This is consistent with [Render Free sleep](https://render.com/docs/free), not proof of the internal cause. Free sleeps after 15 idle minutes. Check service events, database connection times and billing before choosing an always-on instance.
- The Dec 24 read-only Atlas sample had 7,656 balls averaging 3,268 bytes. At 2.785 s each this projects to about 101 MB per continuous day before indexes. [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) allows 0.5 GB. Budget for roughly 4 GB more plus indexes and growth through January. Review storage and backup options before enabling continuous compute. Never prune history without explicit authorization.
- [Groq free limits](https://console.groq.com/docs/rate-limits) for openai/gpt-oss-20b list 100 requests/day and 10/minute. At three outcomes per request the game needs over 10,000 requests/day for commentary alone. The default process budget reserves capacity for fans and recaps, allowing at most 33 commentary batches per rolling day. It resets on restart. Check organization-wide usage and token limits. Do not use extra keys to bypass quota.
- No automatic submission. Confirm the official deadline, repository access, hosting budget, capacity, replacement of any previously exposed credentials and actual phone behavior before sharing.
