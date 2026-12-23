# Krikbuzz Live · India AI Open Round 2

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
| GET /api/health | status and latest seq |
| POST /api/auth/signup | name, email, password → token and user with id, name, email, role |
| POST /api/auth/login | email, password → same envelope |
| GET /api/matches | matches array with cycle, seq, innings, first, second, target, paused and result |
| GET /balls?since=0 under match | balls array after exclusive cursor, up to 100, plus latest. Repeat using last seq until caught up. |
| WS /ws?matchId=demo&since=0 | replay then live JSON. Ball fields include type=ball, seq, matchId, cycle, innings, over, label, outcome, batter, bowler, runs, timestamp, commentary, source and state. Other types are ping, control, commentary, leaderboard, summary and chat. |
| POST /predictions under match | cycle, innings, over as integers and bucket as 0-5, 6-10 or 11+. Returns pick. |
| GET /leaderboard under match | top 50 array of _id, name, points |
| GET or POST /chat under match | recent 50 messages or send message string of up to 280 characters. Returns saved message. |
| POST /ask under match | question string of up to 300 characters → answer and source |
| GET /summaries?cycle=1 under match | stored innings highlights |
| POST /simulate under match | admin action pause, resume or step. Empty body steps once. Returns snapshot. |

400 indicates bad input, 401 missing or invalid credentials, 403 insufficient role, 409 duplicate or locked prediction or existing email, 422 abusive message, 429 excessive messages. See tests/live.mjs for working requests.

## Assumptions awaiting official confirmation

No official attachment was available. The JSON envelopes, field names, auth on Ask, public reads, simulation commands and pagination follow the supplied brief plus local design choices. All signed-in accounts can participate. The leaderboard is cumulative across cycles. A started partial final over is scored using actual runs including extras. No points for unplayed overs. The first delivery locks even when illegal. The public id and sequence persist across cycles. Match result is shown for one interval. A fresh match starts immediately on the next tick. Deadline supplied as December 27, 2026 at 11:59 PM IST, subject to organizer confirmation.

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
| Enable optional wicket pushes | node tests/create-push-key.mjs and configure VAPID_JWK and VAPID_CONTACT on the backend |
| Continuous integration | .github/workflows/verify.yml with isolated MongoDB |

Additional public GET /api/matches/demo/wickets returns publicKey. An empty key means alerts are disabled. Authenticated POST on the same path accepts endpoint and enabled and returns enabled. The browser handles permission and subscription. Do not commit .private or publish credentials. The production frontend never needs the Groq key or MongoDB URI.

