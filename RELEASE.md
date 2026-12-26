# Krikbuzz Live • December 26 release decision

The release branch is merged. Render verified reader 272b066 with consecutive deliveries 10458 through 10463. The second image enables compact writes and managed push. Check X-KB-Revision on /api/health for the running commit. Older matrix entries describe the baseline.

[AccioJob rules](https://acciojob.com/aiopen/rules) list December 26 at 11:59 PM for submission and January 31 for link availability. Confirm the signed-in brief. It was not available here. Prepare the repository, live link and three lines below. The 15–20 minute AI walkthrough requires a camera and microphone and allows one attempt.

## Three lines for the entry

Krikbuzz Live simulates continuous T20 matches with a live scorecard and ordered WebSocket replay.
Fans predict upcoming overs, earn points, follow the leaderboard and chat during the match.
Groq helps generate commentary, moderate chat and answer questions using verified score data, with labeled fallbacks when unavailable.

[Repository](https://github.com/anujkum9051/krikbuzz-live) · [Live website](https://krikbuzz-live-sable.vercel.app) · [Backend](https://krikbuzz-live-saka.onrender.com/api/health) · [Walkthrough](WALKTHROUGH.md)

## Production controls

Docker defaults KB_COMPACT_WRITES and KB_MANAGED_PUSH to true. The application outside Docker defaults both to false. To stop compact writes set KB_COMPACT_WRITES=false and redeploy with the dual reader. Emergency revision 272b066 supports mixed data. Do not deploy 679af34 after the first compact insert.

An explicit VAPID_JWK takes precedence. Otherwise managed mode generates a server key once and persists an encrypted identity in push_identity using Spring Security stronger encryption with a random salt and VAPID_WRAP_SECRET or the stable JWT_SECRET when absent. Preserve this wrapping secret before rotating credentials. Decryption failure disables push without replacing the key. The HTTPS contact defaults to the maintainer's GitHub profile. Override with VAPID_CONTACT if needed. The isolated PushIdentityTest verified signing, persistence and wrong-secret rejection. The earlier Windows staging key is unrelated. Do not switch keys on active subscribers.

## Readiness matrix

| Area | Production evidence on 679af34 or earlier | New branch and open items |
|---|---|---|
| M1 authentication | Public write denials. Isolated signup, roles, refresh, reopen, expiry and revocation previously passed | Unchanged. Check overnight restoration on the target browser. |
| M2 simulator | Continuous cycles while awake, restart tested in isolation | DeliveryClock retries early claims within owner grace. Engine records stage durations over 200 ms. Same 2750 ms interval. New latency unmeasured. |
| M3 realtime | 605.008 s, 50 clients, 216 balls, 10,800 frames, no missing, duplicate or unordered frames. Replay passed. Mean/p95/max latency 409.3/460.5/1593 ms, ±137 ms. Five intervals exceeded 3 s and 15 estimates exceeded 1 s | Strict timing failed. No new load test. New Hub relay uses persisted head hints and existing replay. |
| M4 predictions | Isolated locks, illegal first ball, duplicate rejection, 10/3/0, history and three views previously exercised | Picks recovery now uses the mixed reader. Packed query tested. No end-to-end points rerun. |
| M5 chat | Isolated rate limit, block and two-way delivery previously checked | Two Spring JVMs exchanged one message each through the optional relay using a protocol emulator. |
| M6 AI | Public sample 5 genuine lines, 211 fallbacks. Isolated grounded answer and moderation verified previously | SharedBudgetTest passed across quota contention, restart and Retry-After. No new provider requests. Full fresh coverage unavailable. |
| M7 quality | Approved frontend built, seven viewport widths and offline recovery passed | Unchanged. New Java code compiled, targeted evidence below. |
| G1 recap | Three genuine highlight selections verified separately in isolation, production fallback observed | Unchanged. No combined all-green provider claim. |
| G2 voice | Denial, text and simulated speech callback checked | Real-device microphone required. |
| PWA | Production desktop Chrome install, standalone and offline relaunch passed | Confirm on phone. |
| Wickets | Signed requests and subscriptions previously tested, production key empty at last check | Prepare-Push.ps1 prepared an ignored Windows DPAPI key. No production activation or device receipt. |
| Redis | Previously MongoDB-only | Optional RedisFeed with Jedis, bounded publisher, reconnect, no self echo. Local relay assertions passed with a protocol emulator. Real Redis and TLS not verified. |

## Storage and rollout runbook

Read-only Atlas sample on Dec 26 measured 34,152,741 data bytes plus 831,488 index bytes. There were 10,368 deliveries occupying 34,117,259 bytes plus 352,256 index bytes. Every old record stays in place. Each new compact document retains the same numeric _id, cycle, innings, over and source fields. Binary v1 stores the timestamp, roster references, innings and player counters, extras, toss, free hit, results, pause and over information. A checksum protects the binary payload. The fixed roster and fallback wording are part of the format. Preserve them when adding a version. Nonstandard commentary remains literal. An in-memory comparison of the original and decoded wire JSON precedes the insert. Mismatches use legacy storage. Groq still updates source and commentary by ID.

The original compact round-trip and real Mongo tests passed. After encoding repeated winner text, the mixed replay test passed again with 500 compact inserts averaging 192.334 BSON bytes. This included a legacy first ball, missing checkpoint recovery, reading with writes off and a commentary patch. No production migration was run.

Run `node tests/capacity.mjs`. Optional inputs in order are data bytes, index bytes, balls bytes, ball count, ball index bytes, compact average, days, other growth bytes. At the unchanged interval, 37 full days produce 1,162,473 deliveries. Using the observed 33.98 index bytes each and a 25 MB allowance for summaries, AI text, accounts, chat and other growth gives 323,062,690 bytes, **35.39% free** against a conservative 500 MB. [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) limits storage and transfer. This conditional estimate assumes prompt cutover, similar distributions, one database and no other material growth. Every extra active hour of legacy writes uses about 4 MB above plan. Check the Atlas cluster metric daily and after each release. Recalculate after 1,000 new records. If projected use exceeds 350 MB, secure additional capacity or plan a separately approved archive with online replay. No TTL, pruning or rewriting of existing balls. Finite free storage cannot preserve unlimited history.

1. Obtain approval before remote publication that might trigger preview builds, merge, production configuration or deployment. Keep the source ZIP and Git bundle. Verify repository permissions and a recoverable private database backup. Keep only one active simulator deployment during cutover.
2. After approval publish the branch, review the diff from 679af34, then deploy the dual reader with KB_COMPACT_WRITES=false or absent. Confirm health revision, sequence advancement, replay and current standings. Wait until all legacy processes are retired.
3. After explicit production write approval, set KB_COMPACT_WRITES=true in Render. Keep TICK_MS unchanged. Record the last old sequence. Compare replay either side, verify compact BSON, verify a restart and recheck the forecast. Legacy documents migrate by coexistence, with no backfill or delete.
4. Roll back compact writes by setting KB_COMPACT_WRITES=false on the same dual-reader release. It still reads compact rows. Before the first compact insert only, the old binary can be redeployed directly. After any compact insert, never point legacy-only code at the mixed database. Keep the dual reader, or restore a separate expanded database and verify every record before an approved switch.
5. KB_REDIS_URL is optional. Leave unset on Render. Use a private authenticated rediss URL remotely and a distinct KB_REDIS_CHANNEL for each environment. Only loopback accepts plaintext. A peer loads the authoritative Mongo head on a hint. Transient chat, commentary and leaderboard events can be lost during Redis outages. Reload via HTTP. Unset the URL to disable. Test real Redis with `mvn -f backend/pom.xml -Drelay.port=6379 -Dtest=RelayTest test`, then `node tests/relay.mjs` with a local MongoDB, Redis and packaged jar. Test ports are MONGO_PORT and RELAY_PORT. No paid Redis is required for one server.
6. Keep the original managed key. Test an opted-in phone, a wicket, notification click and unsubscribe. Do not substitute the unrelated Windows staging key.
7. Keep JWT_SECRET stable, exact FRONTEND_URL and HTTPS. No browser keys. Verify replacement of any exposed historical credentials. Groq quota reservations share one ai_quota document with revision checks. The ledger begins empty, so verify remaining account quota at rollout. Provider enforcement still applies. [Groq](https://console.groq.com/docs/rate-limits) lists 100 requests/day for openai/gpt-oss-20b. The default commentary share allows 33 batches/day. Three balls per batch at 2750 ms requires about 10,473 requests/day before moderation or Q&A. Request higher limits or evaluate a separately authorized always-on local model. Never mislabel fallback.
8. [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes and shares 750 hours/month. No artificial keepalive. For dependable operation choose an approved always-on instance or an existing continuously powered server with HTTPS, WSS, monitoring and backup connectivity. Nothing was purchased. Confirm final link reachability through January 31.

## Focused checks

Use Java 21 and local MongoDB only. Run `mvn -f backend/pom.xml -Drecovery.mongoPort=27017 -Dtest=PackedBallTest,SharedBudgetTest test` in a POSIX shell or quote each -D argument in PowerShell. The real Redis transport test requires its own server. The initial Windows emulator blocked asynchronous pub/sub until switched to nonblocking sockets. The successful two-node probe used the emulator and compared four consecutive full frames and authenticated cross-node chat in both directions. It preceded the final winner-phrase encoding optimization. No old suite or benchmark was repeated. For the original evidence see [FINAL_REVIEW](FINAL_REVIEW.md).
