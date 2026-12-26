**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

## Release review • 25 December 2026

Use [FINAL_REVIEW.md](FINAL_REVIEW.md) for the current matrix, evidence, limitations and hosting decisions. The records below describe earlier revisions. The backend package passed 26 tests with MongoDB. Vite built successfully and the isolated browser, recovery and two-process suite passed. Production Chrome installed, entered standalone mode and relaunched offline. Current source verifies complete Groq sentences, preserves explicit fallback labels and includes a reproducible installation test. Next, check the deployed revision and run the public probes in README. Physical microphone and push testing, provider capacity and continuous hosting remain open.

# Release regression record

## Replay-cache follow-up

23/23 Java tests passed including replay of patched AI commentary from the shared encoded cache. Local Java 21, test server and Mongo on loopback. 50 clients received 600 frames over 12 consecutive deliveries 20–31. Mean interval 2778.1 ms, max 2816 ms. Delay mean 40.1 ms, p95 229 ms, max 231 ms with 3 ms uncertainty. No missing, duplicate, out-of-order or socket errors. Reconnect passed. These figures are local only.

## First deployment of ba149e7

Vercel served index-CtCg1xhZ.js. Render returned only status at health, 401 on anonymous private history and 103 consecutive balls in one replay. The public browser connected in 3135 ms and verified frames 7076–7086, offline recovery and all tested widths without page errors. Public auth guards passed. Push was unconfigured. A rollout probe took 42901 ms to return the previous backend. The stored log had a 232256 ms interruption at 7049. Cold start, deployment and database timing cannot be separated without hosting logs.

The first post-rollout benchmark received 600/600 frames across 50 clients for 7060–7071 with no gaps, duplicates or order errors. Intervals averaged 3077.6 ms and peaked at 5860. Raw clock subtraction produced a negative minimum of -106 ms, average 245.8 ms, p95 3332 ms and max 6040 ms. These are uncalibrated diagnostics. This run failed both timing targets. The updated probe measures the server timestamp between client send and receive on ten health checks and reports offset uncertainty. It requires even the upper bound on maximum latency to be within one second. No timing samples are dropped.

## Earlier baseline and isolated tests

Baseline origin/main 2ebb952, public and read-only. Browser navigation through connection took 6697 ms including a 3638 ms page load, snapshot response by 4072 ms and history by 5292 ms. Socket opening started at 5524 ms. No cold boot was observed. Public load probe covered sequences 6681–6692 on 50 clients, 600 frames. First health 475 ms, match 283 ms, WS open mean 1141.5 ms, p95 1259 ms, max 1404 ms. Intervals averaged 2590.8 ms with max 3188. Observed delay averaged 187.7 ms with p95 282 and max 2366. Zero missing, duplicate, out-of-order or socket errors. Replay passed. The baseline failed both worst-case thresholds.

Release candidate, isolated loopback MongoDB 8 and Java 21. Maven package passed 22 tests, zero skipped. Vite built 1585 modules. The isolated run opened 50 clients for 200 frames with p95 28 ms and max 29 ms. The automated cycle reached sequence 239 with two three-highlight recaps. The replay test verified every sequence across innings and match boundaries. Forced frame loss, duplicate and delay tests checked displayed scores and ordered commentary 241–255 over two connections. The first test version assumed a separate paint for each replayed score and counted an initial handshake delivery as live. It now verifies the actual dropped cursor and ordered DOM entries.

Two Chrome contexts exchanged chat both ways. An independent mobile viewport and two tabs verified prediction locking, pending picks, next-window admission, points and leaderboard. Chrome restart, refresh and offline persistence passed. The isolated Java runner also checked session continuity across JVM restart, intentional 2-second expiry, refresh, logout and revocation. Two JVMs observed identical sequences 272–279 in the second trial. Genuine Groq commentary, exact run rate, SAFE and BLOCK, and a three-fact innings recap were verified using the isolated provider script. This did not access the production database.

One later two-JVM test timed out during startup. Sampling the shared replay boundary revealed a one-delivery difference in starting heads. The test now measures both heads first and compares identical sequence ranges. Rerun passed sequences 7–14. After reserving recap capacity, a fresh run passed 22 Java tests, then local WebSockets (200 frames at 36 ms p95 and 37 ms max), a 248-ball replay, browser sequence 250–264, refresh revocation and two JVMs serving the same sequence 268–275. Continuous failover and host saturation remain unverified.

Reproduce with README commands. tests/fanout.mjs now compares calibrated client time with the server timestamp taken before Mongo insert. It includes network and clock error. The probe uses 12 complete deliveries after all sockets open. It checks reconnect separately. A pass measures that sample only. Check tests/production.mjs for public browser validation. No production writes, personal test accounts or billing changes are needed.

## Historical verification · December 23, 2026

These results supersede earlier runs below. All matches are simulated T20 matches. The real-time stream carries simulator events, not real-world fixtures.

| Check | Observed result |
|---|---|
| Maven offline package with Java 21, isolated copy of backend sources | 10 tests passed, no failures, errors or skips |
| Vite production build with isolated API origin | Passed, 1,583 modules |
| tests/live.mjs on local MongoDB | FAN signup, duplicate email, login, wrong password, protected writes, admin controls, 422 moderation, five accepted messages and 429 on the sixth passed |
| 50 simultaneous local clients | 200 ordered receipts across four balls, p95 35 ms, maximum 38 ms. Reconnect matched the five replayed/live sequences against HTTP history |
| Prediction race and leaderboard | Concurrent duplicate returned one 200 and one 409. A late submission returned 409. All three buckets were submitted and the winning fan had 10 points |
| tests/cycle.mjs | Advanced through both innings, two summaries and the next cycle at sequence 249 |
| tests/chat-browser.mjs | Two separate Chrome contexts and fan accounts sent one message each on an isolated database. Both received one frame and displayed one copy per message |
| tests/browser.mjs and frontend/dashboard.test.mjs | Registration, login, simulated speech callback, fallback Ask, prediction lock, offline reload and scorecard passed. No horizontal overflow across three views at 320, 375, 768, 912, 1024 and 1440 px. Network errors during forced offline mode are expected |
| tests/restart.mjs | Full match and latest ball deep equality after separate JVM starts on local MongoDB at sequence 1 and on Atlas krikbuzz at 771 |
| tests/provider.mjs with live Groq and an isolated local database | Accepted commentary, run-rate answer matching the stored delivery, accepted and blocked moderation passed |
| tests/public.mjs | Public API, unauthorized writes and three ordered events passed locally and on the restarted Atlas-backed API |
| Combined preview | First 37 stored deliveries after sequence 771 used validated Groq selections. A 13-ball WebSocket sample received 13 corresponding commentary patches with matching player names in storage |

The browser suite ran on an isolated Vite build at http://localhost:5196 with API port 18085 and Groq disabled. Set UI_URL for the dashboard and browser tests. The chat test targets this isolated UI explicitly. Use only a disposable database for tests that send chat, sign up fans or step the simulator.

Groq selects the order of a small set of approved phrases per outcome group. Java attaches the exact delivery facts. A Groq label includes reuse of this validated selection. It does not imply a fresh model call. A missing or rejected selection leaves the score fallback intact. The process-local request budget and cache reset at restart. This run does not establish continuous free-tier availability, hosted latency or real microphone input.

# Initial local verification · December 22, 2026

Windows, Amazon Corretto 21.0.13.1, Maven 3.9.12, Spring Boot 3.5.7, Node 24.14, MongoDB Community 8.0.12 and headless Chrome. The workstation test used loopback MongoDB on port 27189. The release preview uses API port 8088 and frontend port 5188. No provider secrets were used.

| Check | Observed result |
|---|---|
| Maven package | BUILD SUCCESS. JUnit and Mockito ran 4 tests, 0 failed, 0 errors, 0 skipped. Covers wicket and legal-ball endings, tie, successful chase, illegal deliveries, strike, bowling, fact totals, publish order and cycle. |
| Vite production build | Passed with Vite 7.3.8. Final build reported 238.59 kB JavaScript and 9.41 kB CSS before gzip. |
| API authorization | Passed signup, duplicate email, login, incorrect password, unknown role field rejection, anonymous chat denial, fan simulation denial and admin actions. |
| 50 concurrent native sockets | First local run 200 observations, p95 150 ms and max 152 ms. Release run 200 observations, p95 73 ms and max 92 ms. Four consecutive live balls per client. All sequences contiguous. |
| Reconnection | Closed client, generated four missed balls, subscribed from old cursor and stepped again. Five ordered sequences matched HTTP history. Timing of the fifth event relative to replay is scheduler dependent. |
| Picks | Two simultaneous submissions yielded 200 and 409. A separate fan after the first delivery got 409. Tested all three buckets and winning total of ten. No deliberate process crash during settlement. |
| Chat | Local abusive input got 422. Five accepted messages appeared in history and on the socket. Sixth got 429. |
| Ask | Verified fallback responses for top scorer, wickets, rate, boundaries and required runs. Injected 999999 did not appear. No live Groq responses tested. |
| Restart | tests/restart.mjs launched the JAR against an isolated database, stopped and relaunched it. The entire first snapshot matched before the next tick. Passed again with the release JAR. |
| Match lifecycle | tests/cycle.mjs advanced a local game, observed Delhi win by eight wickets, new cycle at seq 230 and two saved three-line summaries. Random runs will differ. |
| Browser | Headless Chrome opened production, signed up, opened scorecard, asked for top scorer, checked 375px overflow and reopened saved scorecard offline. Final browser test exited 0. |

The timing calculation subtracts the server delivery timestamp immediately before persistence from receipt time on the same computer. It includes local database and fan-out time. This short test does not predict remote performance or sustained availability.

## Reproduction

On a disposable database configure ADMIN_EMAIL and ADMIN_PASSWORD in both the backend and the test shell. Keep GROQ_API_KEY empty to reproduce fallback tests. Start the server and wait for health. Run the following separately from the repository root with Node 24 and Java 21 on PATH.

~~~sh
mvn -f backend/pom.xml package
npm --prefix frontend ci
npm --prefix frontend run build
node tests/live.mjs
node tests/cycle.mjs
node tests/restart.mjs
npm --prefix tests ci
node tests/browser.mjs
~~~

Package before launching the JAR, especially on Windows. Set TEST_URL for a non-default backend, MONGO_PORT for the restart test and UI_URL for a running production preview with Chrome installed. Browser checks require a fallback response. Dev mode does not install the service worker. The restart script uses port 18084 and leaves a small randomly named restart database. Test scripts create fan accounts, alter scores and resume simulation. Use a clean database to keep the leaderboard test within the top 50.

## Failures resolved and scope

Automatic Mockito agent attachment stalled in the sandbox. Surefire now preloads the agent. A locked Windows JAR blocked one rebuild. The release uses krikbuzz-live.jar. An early preview check ran during startup. An offline reload failed because cached static files varied by request headers. The public static cache now ignores Vary on network failure. Online and offline checks passed on retry.

Docker, cloud hosts, Atlas, real Groq, microphone permission, multi-day load, real device testing and official schema compliance remain unverified. No score or uptime is guaranteed.



## Second audit · December 22, 2026

- Maven packaged the updated JAR. Nine tests, zero failures, errors or skips. New tests cover Groq minute/day reserve logic and Retry-After, verified-answer selection and rejection of a fictitious numeric response, deterministic replay buffering, and ES256 verification of a Web Push request using an ephemeral key. The first quota test exposed incorrect accounting of foreground calls against the background allowance. Fixed and rerun.
- Production Vite build passed, 1,581 modules, 240.52 kB JavaScript and 9.45 kB CSS. The earlier sizes in this document describe the original release.
- tests/live.mjs passed before and after adding alerts. Each run used 50 sockets receiving four consecutive balls. The first run measured 26 ms p95 and 27 ms maximum. The final run measured 63 ms p95 and 65 ms maximum. No gaps or duplicates were observed. This is loopback evidence only.
- API passes included registration, duplicate rejection, attempted role assignment, good and bad passwords, fan and admin authorization, chat counts, fallback 422, rolling 429, competing prediction requests, locking, ten-point winner and fallback questions covering all required categories. tests/public.mjs passed on localhost for health, match, history, chat and leaderboard reads, four anonymous write denials and three live deliveries.
- tests/cycle.mjs recorded Delhi winning by two wickets, a new cycle at sequence 1135 and two stored summaries with three lines each. Outcomes are stochastic.
- Browser test exited 0. Chrome signup, scorecard, simulated voice input, fallback Ask, 375 px width and offline reload passed. Expected network errors occur after deliberately disconnecting the browser.
- The first expanded restart test timed out on the second boot. The startup allowance was increased and first-tick timing made configurable. On rerun the saved local snapshot and latest ball both matched after a fresh JVM start. The Atlas test uses the same comparisons with an isolated database, but has not been run.
- PowerShell parsed all four setup and launch scripts without syntax errors. This does not verify cloud authentication. The public push config returned an empty key as expected in the local preview. No permission prompt, real push or paid calls were triggered.
- Unexecuted checks include live Groq tests/provider.mjs, Atlas persistence, Docker images, GitHub Actions and hosted endpoint and latency checks. No external account credentials were present. Follow DEPLOYMENT.md to run these independently.


## Windows credential dialog and preview verification

- Configure-Cloud.ps1 -SelfTest passed. Three Windows text boxes use system password masking and enabled shortcuts. The test pasted a multi-character sample through each control's Paste method and checked the complete length. It also checked the krikbuzz URI path and an encrypted DPAPI round trip using random data. No real credential or system clipboard was used in the test.
- The updated tests/restart.mjs passed locally on MongoDB port 27189. The saved match snapshot and latest delivery both matched across Java processes at sequence 1. This result is local only.
- The restarted API returned healthy on 8088. The production preview returned HTTP 200 on 5188. The browser showed Connected and LIVE and the displayed second-innings score advanced from 22/1 to 28/1.
- Live Atlas and Groq verification was pending at this checkpoint. See the subsequent cloud results. The provider test requires Groq-sourced commentary with the correct players, a rate answer matching Java facts, accepted chat classified by Groq and a blocked message returning 422.

## Clipboard and live cloud results · December 22, 2026

- On each of the two masked secret inputs the button, Ctrl+V handler and context-menu handler reproduced a 2,051-character dummy value exactly. All six checks used a Windows Forms DataObject in memory. The automation desktop denied access to the real clipboard, so actual OS clipboard transfer was not independently verified. The form was shown and Save and Continue completed. No clipboard contents or secret values were logged.
- Atlas PASS. tests/restart.mjs ran against the krikbuzz database through the configured Atlas SRV connection. After a new delivery it stopped Java and started a fresh JVM. Both the saved match snapshot and the latest ball compared equal.
- Groq PASS. tests/provider.mjs used the real service and an isolated local score database. It required Groq-sourced commentary naming the correct batter and bowler, a Groq answer with a rate calculated from the delivery, and a Groq-classified allowed post. The abusive example outside the local word list returned 422.
- Combined preview PASS. Both services restarted with the saved settings. Public reads, anonymous write denial, three consecutive WebSocket events and the frontend HTTP check passed. A separate live read found five Groq-sourced deliveries among the first twelve stored in Atlas. An authenticated Ask response had source groq and its rate matched the stored live score. This was a short sample. No sustained capacity or hosting guarantee is implied.
