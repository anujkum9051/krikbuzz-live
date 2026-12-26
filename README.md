**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

# Krikbuzz Live · India AI Open Round 2

**Submission review • 25 December 2026** — [Website](https://krikbuzz-live-sable.vercel.app) · [Backend health](https://krikbuzz-live-saka.onrender.com/api/health) · [20-minute walkthrough](WALKTHROUGH.md) · [Final evidence matrix](FINAL_REVIEW.md)

This is a simulated T20 match. See FINAL_REVIEW.md for measured limits and separate local, provider and public tests. For Render builds exposing RENDER_GIT_COMMIT, compare the X-KB-Revision response header on /api/health to the submitted Git revision.

A simulated T20 match with native WebSockets, over predictions, chat and grounded cricket answers. The public landing page opens straight into the live match. The two fictional clubs are Mumbai Tide and Delhi Falcons.

## Try it on this PC

Open [the local preview](http://localhost:5188). If it is stopped, run **Start-Local.cmd** from the original project folder. This convenience script uses the prepared Java 21, MongoDB, frontend build and private test settings in this workspace. It needs the adjacent work directory and the ignored build files. Allow up to a minute for startup. Test accounts persist locally. Use Sign in → New here? Sign up. Select Scorecard for player details.

For the local demo admin use desk@example.test and the random password in the private work/admin.txt file two directories above this repository. Never share that file. The shortcut prints process IDs for services it starts. To stop a shortcut-launched service verify its ID with Get-Process and use Stop-Process -Id with that ID. Stop Java before Mongo. A running Java process can lock the JAR on Windows.

## Portable setup

On a new machine with Docker Compose v2 run **./start-compose.ps1** from PowerShell. It generates an ignored .env if missing and runs docker compose up --build -d. Open http://localhost:5173. Use docker compose logs backend to troubleshoot and docker compose down to stop. Mongo data lives in a named volume. No Groq key or admin is required for fan mode. Docker is unverified on the development machine.

For a manual development environment use Java 21, Maven 3.9, Node 24 and MongoDB 8 on localhost:27017. Set process variables from backend/.env.example in your shell or IDE. Spring does not automatically load the example. JWT_SECRET must be a new high-entropy value. A PowerShell example for a temporary development session follows.

~~~powershell
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
mvn -f backend/pom.xml package
java -jar backend/target/krikbuzz-live.jar
~~~

In a second terminal run npm ci then npm run dev in frontend. Use http://localhost:5173 and check http://localhost:8080/api/health. For production output run npm run build. Use an exact FRONTEND_URL origin, without a trailing slash. VITE_API_URL is compiled at build time. For the prepared preview the ports are 5188 and 8088 and Mongo uses 27189. Rebuilding for different ports changes the preview.

## API reference

Use JSON bodies and Bearer authorization on writes other than auth. Public reads do not need a token. All times in event payloads are epoch milliseconds. The only match id is demo. The match prefix below is /api/matches/demo.

| Method and route | Input and output |
|---|---|
| GET /api/health | `{"status":"ok"}` |
| POST /api/auth/signup | name, email, password → token and user with id, name, email, role |
| POST /api/auth/login | email, password → same envelope |
| GET /api/matches | matches array with cycle, seq, innings, first, second, target, paused and result |
| GET /balls?since=0 under match | balls array after exclusive cursor, all deliveries through the captured latest sequence, streamed in internal pages of 100. Use a recent cursor for small reads. |
| WS /ws?matchId=demo&since=0 | replay then live JSON. Ball fields include type=ball, seq, matchId, cycle, innings, over, label, outcome, batter, bowler, runs, timestamp, commentary, source and state. Other types are ping, control, commentary, leaderboard, summary and chat. |
| POST /predictions under match | innings, over as integers, optional cycle (recommended) and bucket as 0-5, 6-10 or 11+. Returns pick. |
| GET /leaderboard under match | top 50 array of _id, name, points |
| GET or POST /chat under match | recent 50 messages or send `{"text":"..."}` (legacy `message` also supported) of up to 280 characters. Returns saved message. |
| POST /ask under match | question string of up to 300 characters → answer and source |
| GET /summaries?cycle=1 under match | stored innings highlights |
| POST /simulate under match | admin action pause, resume or step. Empty body steps once. Returns snapshot. |

400 indicates bad input, 401 missing or invalid credentials, 403 insufficient role, 409 duplicate or locked prediction or existing email, 422 abusive message, 429 excessive messages. See tests/live.mjs for working requests.

## Release architecture

```mermaid
flowchart LR
  A[React / Vite / Tailwind on Vercel] -->|Bearer REST| B[Spring Boot 3.5 / Java 21 on Render]
  A <-->|Native WebSocket| H[Hub]
  B --> E[DeliveryClock and Engine]
  E -->|Atomic ball and score| M[(MongoDB)]
  E -->|After insert| H
  E --> P[Prediction settlement worker]
  P --> M
  E --> G[Groq workers]
  G --> H
  B --> M
```

The match snapshot includes the prediction window and score cursor. History loads independently. WebSocket replay starts after the accepted cursor. Registration and the replay boundary share the engine lock. The single writer drains the persisted prefix before queued live frames. The client rejects gaps and duplicates, checks liveness and backs off from 0.5 to 8 seconds. Replayed scores can render together. Only real simulated events update the score.

GET /api/matches/demo/predictions requires Bearer auth and returns the fan's last 40 predictions, window and seq. Only the next unstarted over is eligible. A leading wide or no-ball closes the window. For the three ordered buckets a correct pick earns **10**, an adjacent one **3**, and the other extreme **0**. A started partial over uses actual runs with extras. Unplayed overs are void for zero and excluded from the standings. Prior settled records keep their original awards. Unique inserts and conditional updates on null points prevent duplicate credit. Match resets do not reset seq. An automatic cycle starts on its first delivery, so its first visible open target is over 2.

Sessions use 15-minute access tokens and a 30-day opaque HttpOnly Secure partitioned cookie. POST /api/auth/refresh and /api/auth/logout require the cookie and X-KB-Session header with value 1. Logout revokes the session. Clients predating this change must sign in once. Browsers blocking partitioned cross-site cookies may need a same-site deployment. Only access tokens reside in sessionStorage. Never put secrets in frontend variables.

Groq selects verified Java fact keys for questions and recaps. Stored names, scores and results supply the text. Three-key innings recaps fall back to deterministic facts. Rate limiting and timeouts can yield local moderation and cached or factual commentary. User messages can be sent to Groq. Do not include secrets. The quota cannot guarantee fresh provider output for every delivery.

### Commentary and source attribution

The backend queues up to three real outcomes, flushing at six seconds or innings end. It sends sequence numbers and outcome descriptions to Groq. The prompt uses aliases Ravi and Dev for the batter and bowler. The server validates role order, wording and outcome before expanding player names. Only accepted model sentences carry `groq-line`. A delivery starts with the existing deterministic line and retains it during outages, exhausted quotas or invalid output. The label `groq` on older balls means a model-selected opening. Existing records are unchanged. Run tests/provider.mjs with a local MongoDB and a privately supplied key to check provider availability. Do not use the provider test against the live database.

## Deployment and repeatable checks

Keep Render rooted at backend with its Dockerfile and Vercel at frontend with Vite. Configure MONGODB_URI, JWT_SECRET, FRONTEND_URL and optional ADMIN_EMAIL, ADMIN_PASSWORD, GROQ_API_KEY, GROQ_MODEL, GROQ_RPM, GROQ_RPD, VAPID_JWK and VAPID_CONTACT only on the backend. PORT is supplied by Render. TICK_MS defaults to 2750. FIRST_TICK_MS and ACCESS_SECONDS override initial delay and token lifetime. VITE_API_URL is the HTTPS backend origin. Verify the exact frontend origin, HTTPS and WSS. Free Render can sleep after idle periods. See [Render free limitations](https://render.com/docs/free). Do not run another dev writer on Atlas.

With local MongoDB on port 27017, Chrome, Node 24 and Java 21 installed, run these from the root. Use a dedicated test database server. In PowerShell on Windows use npm.cmd when script execution is restricted.

```powershell
mvn -f backend/pom.xml "-Drecovery.mongoPort=27017" package
npm --prefix tests ci
npm --prefix frontend ci
$env:VITE_API_URL='http://127.0.0.1:18085'
npm --prefix frontend run build
npm --prefix frontend run preview -- --port 5196 --strictPort
# In another terminal at the repository root
node tests/isolated.mjs
# Public read-only benchmark, run once with owner authorization
$env:TEST_URL='https://krikbuzz-live-saka.onrender.com'
$env:SOAK_SECONDS='605'
node tests/fanout.mjs
node tests/production.mjs
# Optional disposable Chrome profile install test
node tests/install.mjs
```

The latest Maven run passed all 26 tests with a local MongoDB. See FINAL_REVIEW.md for the current evidence and previous public timing failures. The earlier provider test verified a Groq-selected opening, a grounded run-rate response, moderation and a three-highlight recap. The initial production baseline received 600/600 frames, p95 282 ms and maximum 2366 ms. See [test evidence](TEST_RESULTS.md) for version-specific measurements. Two JVMs can share the Mongo clock and tail the durable log. Side events are local to each process. Redis, horizontal fan-out and guaranteed uptime remain outside the measured deployment.

## Assumptions awaiting official confirmation

No official attachment was available. The JSON envelopes, field names, auth on Ask, public reads, simulation commands and pagination follow the supplied brief plus local design choices. All signed-in accounts can participate. The leaderboard is cumulative across cycles. A started partial final over is scored using actual runs including extras. No points for unplayed overs. The first delivery locks even when illegal. The public id and sequence persist across cycles. Match result is shown for one interval. A fresh match starts immediately on the next tick. Check the signed-in deadline immediately. Public rules list December 26, 11:59 PM.

See [architecture](ARCHITECTURE.md), [deployment](DEPLOYMENT.md), [walkthrough](WALKTHROUGH.md), [test evidence](TEST_RESULTS.md), [requirements](REQUIREMENTS_CHECKLIST.md) and [handoff](PROGRESS.md).



## Audit update

Start with the [verified requirement matrix](REQUIREMENTS_CHECKLIST.md) and [test record](TEST_RESULTS.md). Local verification and cloud verification are separate. Run the commands from this folder. The original Windows shortcut needs this workspace's existing tools and private settings. On a fresh checkout use the portable instructions above.

| Task | Entry point |
|---|---|
| Set up free accounts and hosting | [Click-by-click guide](DEPLOYMENT.md#click-by-click-setup-for-a-beginner) |
| Save test credentials locally | Open Configure-Cloud.cmd and fill the three masked fields on Windows |
| Check Atlas krikbuzz only when no simulator is running | .\Verify-Cloud.ps1 Atlas |
| Test the real provider against synthetic data | .\Verify-Cloud.ps1 Groq |
| Check public contract and authorization | Set TEST_URL to the backend origin, then node tests/public.mjs |
| Enable optional wicket pushes | On Windows use Prepare-Push.ps1 and configure VAPID_JWK and VAPID_CONTACT on the backend |
| Continuous integration | .github/workflows/verify.yml with isolated MongoDB |

Additional public GET /api/matches/demo/wickets returns publicKey. An empty key means alerts are disabled. Authenticated POST on the same path accepts endpoint and enabled and returns enabled. The browser handles permission and subscription. Do not commit .private or publish credentials. The production frontend never needs the Groq key or MongoDB URI.

