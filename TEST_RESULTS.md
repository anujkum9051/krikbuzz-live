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

