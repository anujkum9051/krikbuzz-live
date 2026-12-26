**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

## Release review • 25 December 2026

Use [FINAL_REVIEW.md](FINAL_REVIEW.md) for the current matrix, evidence, limitations and hosting decisions. The records below describe earlier revisions. The backend package passed 26 tests with MongoDB. Vite built successfully and the isolated browser, recovery and two-process suite passed. Production Chrome installed, entered standalone mode and relaunched offline. Current source verifies complete Groq sentences, preserves explicit fallback labels and includes a reproducible installation test. Next, check the deployed revision and run the public probes in README. Physical microphone and push testing, provider capacity and continuous hosting remain open.

# Release evidence matrix

IDs follow the supplied brief. No official marking attachment was present. Verification uses the local test server unless explicitly identified as public.

| Item | Code paths | Evidence and limits |
|---|---|---|
| M1 Authentication | Auth, Sessions, Security, services/api.js, main.jsx | tests/live, sessions, isolated exercise FAN isolation, signup, access expiry, cookie persistence, logout and restarts. Cross-site browser policy varies. |
| M2 Simulator | DeliveryClock, Engine, Game, Store, Cricket | EngineTest, RecoveryTest, cycle and replay-sync cover transitions, free hits, tie and checkpoints. Public uptime depends on host. |
| M3 WebSockets | Hub, useLive, deliveryStream | ReplayTest, sync, fanout, isolated. Baseline exceeded latency limits. Check latest measurement before claiming compliance. |
| M4 Predictions | Game.predictionWindow, Picks, usePredictions, Fans | PredictionTest covers all nine award combinations, extras, partial and void overs, recovery. predictions.mjs runs a three-view wager and settlement. |
| M5 Chat | Chat, Groq | live and chat-browser verify HTTP 422/429, persistence and two-way delivery. Provider probe verifies moderation. |
| M6 AI | Groq, Budget, Facts | GroundingTest, BudgetTest and provider. Verified provider rate answer, commentary and moderation in isolation. Quota fallback is expected. |
| M7 Product quality | Dashboard, Fans, tests/isolated and production | Desktop and emulated widths, keyboard labels and offline checks. No real-device accessibility certification. |
| G1 Innings summary | Summaries | cycle checks three lines for both innings. Real provider test accepted three different verified highlight keys. |
| G2 Voice | Fans.Ask | browser.mjs injects a SpeechRecognition callback. Live microphone unverified. |
| Bonus offline | sw.js, manifest.webmanifest, useLive | dashboard.test and production check saved scorecard. |
| Bonus wicket alerts | Wickets, WicketAlerts, sw.js | WicketsTest checks signed requests. No device receipt test. |
| Bonus scaling | DeliveryClock, Hub.recovered | Two local JVMs share MongoDB and reproduce the same delivery sequence. Redis pub/sub absent. No distributed chat or end-to-end high-scale claim. |

## Earlier evidence (historical)



Status describes local evidence only. Marks remain for the judges to determine.

| Area | Implementation | Verification and open items |
|---|---|---|
| Authentication · 10 | Auth, Users, Security. Fan-only registration, normalized unique email, signed roles, protected admin commands. | Passed local API checks including attempted role assignment. |
| Simulator · 12 | Engine, Cricket, Store, Ball, Game. T20, extras, stats, cycles and checkpoints. | Unit, restart and match cycle checks passed. Simplifications in ARCHITECTURE.md. |
| WebSockets · 20 | Hub, useLive. Per-session queue, cursor, ordered replay, gap recovery. | 50 local sockets passed twice. Internet latency, prolonged overload and multiple replicas unverified. |
| Predictions · 15 | Picks. Server-selected period, unique key, conditional point writes and aggregate standings. | Race, late bet and correct winner passed. Confirm official partial-over policy. |
| Chat · 10 | Chat, Groq. Persistent recent history, names, rolling limit, moderation before publication. | Rejection and limit passed locally. Provider path unverified. |
| AI · 18 | Groq, Facts, Summaries. Constrained commentary, fact selection, moderation, cache, cooldown and fallback. | Verified local facts and fallback only. Provider quality, response format and competition acceptance of constrained generation remain open. |
| Engineering · 15 | React dashboard doubles as landing page. Live totals, over, scorecards, account dialog, predictions, chat, rankings, Ask, admin, loading and connection states. | Production build, Chrome signup, Ask, scorecard, 375px width and offline reload passed. No formal accessibility audit. |
| Bonus | Three-line innings highlights, browser dictation, PWA offline scorecard. | Two fallback summaries and offline reload passed. Microphone and Groq ranking untested. Optional wicket push implemented and signing tested. No live delivery or Redis. |
| Deployment | Dockerfiles, Compose, Railway and Vercel settings, environment templates and local Git. | Docker unavailable. No remote publication, Atlas connection, live uptime guarantee or submission. |



## Second audit · detailed release decision

This table supersedes the original summary. Tested means observed on this workstation unless a different environment is stated. The 100-point headings are categories, not a self-awarded score. No organizer attachment was available for schema comparison.

| Mandatory requirement | Evidence | Status and gap |
|---|---|---|
| Auth 10 · signup, login, hashed passwords, JWT, user envelope, FAN/ADMIN and unique emails | Auth, Security and Users. API registration, login, duplicate, bad password and injected role | Passed. BCrypt cost 11 and expiry inspected in code. |
| Protected writes and admin control | public.mjs checks 401. live.mjs tests fan 403 and admin pause, step and resume | Passed locally. Production bootstrap and token rotation remain unverified. |
| Simulator 12 · teams, innings, legal balls, runs, strike, extras, wickets and figures | Cricket and EngineTest plus cycle.mjs | Passed for covered cases. Player figures and rotation reviewed. No exhaustive cricket-law validation. |
| Score, target, result, rate, restart and demo ID | Run through result, cycle change, monotonic seq and innings recap | Passed. Approximately 2.5 seconds plus tick work. |
| Durable state and history | Reopened Mongo with two JVM processes, compared score and latest ball | Local pass. Atlas pending. |
| WebSockets 20 · native, 50 clients, ordered events under one second | Two additional local 200-observation runs and public.mjs | Passed locally. No hosted latency guarantee. |
| Replay buffer, duplicates, reconnect, cursor and status | ReplayTest pauses history while new events arrive. live.mjs compares replay to HTTP. useLive rejects old seq and reconnects on gaps. | Server and cursor tests passed. Client logic reviewed. Network loss under prolonged load untested. |
| Save before broadcast, AI independence | EngineTest verifies call order. Hub priority, bounded executor and timeouts inspected. | Order tested. No slow live provider measured. |
| Predictions 15 · authenticated buckets, first-delivery lock, duplicate rejection and points | Concurrent 200/409, late fan 409, three users and winning total 10 | Passed. Conditional null-point update and compound index reviewed. Confirm partial-over rule. No forced crash mid-settlement. |
| Chat 10 · persistence, identity, time, live delivery, five in ten seconds | GET history and WebSocket counts, invalid input checks in code, sixth post 429 | Passed for tested cases. No cross-instance rate limiter. |
| Moderation, 422 and rejected-message exclusion | Local abuse rule and accepted-message counts | Local pass. Genuine AI decisions unverified. |
| AI 18 · commentary, Ask, moderation, facts | Groq calls and deterministic Java facts. GroundingTest rejects invalid result. tests/provider.mjs requires live labels. | Integrated. Only fallback and controlled outputs tested. Constrained commentary and fact ranking need organizer review. |
| Cache, bounds, rate limits, injection and timeout | BudgetTest, GroundingTest, provider client inspection | Rolling caps, cooldown and invalid text tested. No live 429, queue saturation or timeout experiment. |
| UX and quality 15 · landing dashboard, auth, score, over, commentary, scorecards, prediction, standings, chat, Ask and admin | Chrome signup, scorecard, Ask, 375px and offline reload. Other controls reviewed and APIs tested. | Partial browser coverage. Dashboard doubles as landing. Loading uses a pulsing placeholder. No accessibility certification, exhaustive button matrix or real phone run. |
| Required API shapes | MatchApi, Auth, Chat, Picks, Groq and Hub against prompt, tests/live.mjs and tests/public.mjs | Local contracts exercised. Deployed and exact official schemas unverified. |
| Shipping and availability | Git, Dockerfiles, Compose, provider settings, CI workflow, step-by-step guide | Prepared only. No GitHub remote, Atlas, public release, cloud CI, billing or uptime verification. |

### Bonus status

- Summaries persisted with three fallback facts for each innings. Real Groq ranking remains unverified.
- Voice control filled the question in Chrome using a simulated SpeechRecognition callback. No microphone or recognition provider tested.
- Offline scorecard passed with the production service worker.
- Push sender, subscription route, opt-in UI and worker implemented. Signing and endpoint filtering tested. Physical delivery remains unverified.
- Redis fan-out missing by design until distributed simulation and locking can be tested safely.

