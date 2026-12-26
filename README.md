# 🏏 Krikbuzz Live

A real-time cricket match centre featuring continuous T20 simulation, live scorecards, interactive predictions, fan chat and AI-powered cricket insights.

Built for **India AI Open — Round 2**.

[![Live Demo](https://img.shields.io/badge/Live-Demo-success)](https://krikbuzz-live-sable.vercel.app)
![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-green)
![React](https://img.shields.io/badge/React-Frontend-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-green)

[Setup](#run-locally) · [Test login](#safe-test-login) · [Feature status](#feature-status) · [API](#competition-api-contracts) · [AI usage](#ai-usage-log)

## Live Demo

- **Application:** https://krikbuzz-live-sable.vercel.app
- **Backend:** https://krikbuzz-live-saka.onrender.com
- **Health Check:** https://krikbuzz-live-saka.onrender.com/api/health

## Overview

Krikbuzz Live delivers an interactive cricket viewing experience through continuously simulated T20 matches between Mumbai Tide and Delhi Falcons.

Fans can follow live scores, predict upcoming overs, compete on leaderboards, participate in discussions and ask AI-powered questions grounded in actual match statistics.

All match events are simulated. The application does not depend on external live cricket feeds.

The last verified production application revision was [3bb4deb](https://github.com/anujkum9051/krikbuzz-live/commit/3bb4deb267016a94d1fddd1d04454cf29e9bd9ee). Documentation commits can be newer. See [feature status](#feature-status) for what was actually checked.

## Run locally

Clone the project with Git.

```bash
git clone https://github.com/anujkum9051/krikbuzz-live.git
cd krikbuzz-live
```

Use a fresh checkout and an isolated database. A backend starts writing simulated deliveries automatically. **Never point a local copy at production Atlas.** Choose one setup path.

### Docker Compose

Install Docker with Compose v2 and PowerShell. Run these commands at the repository root in a clean environment with no production variables set.

~~~powershell
./start-compose.ps1
docker compose ps
~~~

The script generates a random JWT secret in an ignored root `.env` from [`.env.example`](.env.example) if the file is absent. It preserves an existing file, so check its database and origins first. Compose builds both applications and starts MongoDB 8 with a named volume. Open [localhost:5173](http://localhost:5173) and check [localhost:8080/api/health](http://localhost:8080/api/health) for `{"status":"ok"}`. Use `docker compose logs backend` for local troubleshooting and `docker compose down` to stop while keeping the volume. This setup path was reviewed in source but was not verified on the development PC.

### Manual setup

Use Java 21, Maven 3.9, Node.js 24 with npm, and a local MongoDB 8 server listening on port 27017. Run both terminals from the repository root. These PowerShell examples use a separate local database.

**Terminal 1 — backend**

~~~powershell
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/krikbuzz_local'
$env:FRONTEND_URL = 'http://localhost:5173'
$env:SERVER_ADDRESS = '127.0.0.1'
$bytes = New-Object byte[] 48
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
mvn -f backend/pom.xml package
java -jar backend/target/krikbuzz-live.jar
~~~

**Terminal 2 — frontend**

~~~powershell
$env:VITE_API_URL = 'http://localhost:8080'
npm --prefix frontend ci
npm --prefix frontend run dev -- --port 5173 --strictPort
~~~

Use the same localhost URLs as for Compose. Stop each process with Ctrl+C. The sample creates a new secret each time you run it. For restart tests, reuse the same private secret and database, then restart only the Java process. The frontend production build command is `npm --prefix frontend run build`.

### Environment references

| File | How it is used |
|---|---|
| [Root .env.example](.env.example) | Compose template. The Mongo hostname `mongo` resolves inside the Compose network. Only variables passed in [docker-compose.yml](docker-compose.yml) reach containers. |
| [Backend .env.example](backend/.env.example) | For manual startup, set variables in the process or IDE. Spring does not load this example automatically. Set `MONGODB_URI`, a high-entropy `JWT_SECRET` of at least 32 characters, the exact `FRONTEND_URL` without a trailing slash and optionally `PORT` (8080). |
| [Frontend .env.example](frontend/.env.example) | Set `VITE_API_URL` to the API origin without `/api`. Vite embeds it at build time. Never put private values in browser variables. |

Groq is optional. Set `GROQ_API_KEY` privately on the backend to enable provider requests. The default model is `openai/gpt-oss-20b`. Adjust `GROQ_MODEL`, `GROQ_RPM` and `GROQ_RPD` only within the account's limits. See [production controls](RELEASE.md#production-controls) for compact history, managed push and rollback. The backend Docker image enables compact writes and managed push by default. Direct Java runs default both off. Keep real environment files, cookies, encrypted backups and private keys out of Git and screen recordings.

## Safe test login

1. Open the **local** dashboard and select **Sign in → New here? Sign up**.
2. Use a fictional display name, a unique address such as `fan-01@example.test` and a fresh password from your password manager. Names allow up to 32 characters. Passwords require 8–72 characters and at most 72 UTF-8 bytes. There is no shared test password.
3. Select **Create account**. Signup grants `FAN` only. Sign out and sign back in with the same local email and password. Use a second browser profile and a different address to check chat or compare standings.
4. For admin review only, set `ADMIN_EMAIL` to a different unused local address and `ADMIN_PASSWORD` to a unique random password of at least 14 characters and at most 72 bytes before starting the isolated backend. Sign in normally. Bootstrap neither promotes a fan nor changes an existing admin password. Never pause or step the public match.

A browser that blocks the secure refresh cookie may require another login. Use HTTPS for deployed clients. Do not share passwords, bearer tokens or session cookies with reviewers.

## Feature status

| Area | Evidence and limitations |
|---|---|
| M1 • Accounts and roles | Earlier isolated checks covered login, fan denial, cookie refresh, browser reopen, interruption, restart and logout. Overnight restoration on the target device remains manual. |
| M2 • Simulator and storage | Two innings, toss, strike, extras, free hits, chase and looping cycles. Compact writes began at sequence 10561. Production replay covered legacy and compact records 10559–10574. The simulator targets 2.75 seconds while awake. Free hosting can sleep. |
| M3 • Realtime | The rollout socket returned 10573–10576 in order. An earlier 605-second public run delivered all 10,800 frames to 50 clients without loss, duplicates or reordering. Five gaps exceeded three seconds and 15 estimated arrivals exceeded one second. Strict timing failed. No equivalent post-rollout load run. |
| M4 • Predictions | Earlier isolated tests checked first-delivery locks including extras, duplicate prevention, pending and next picks, 10/3/0 awards and standings in multiple views. Production standings were read without test writes. |
| M5 • Chat | Two-way delivery, rate limiting and rejection were exercised in isolation. The local filter has less coverage during outages. |
| M6 • AI | Live provider checks succeeded separately for commentary, grounded rate, moderation and summary. An earlier public sample contained 5 generated lines and 211 fallbacks. Fresh commentary on every ball is not achieved. |
| M7 • UI | Prior Vite build and Chrome checks at seven widths from 320 to 1440 px passed. No physical-device or full accessibility certification. |
| Summaries and voice | Groq can rank three verified highlights. Fallback summaries also contain three facts. Speech callback and denial were tested, live microphone transcription remains manual. |
| PWA and push | Desktop Chrome installation, standalone mode and offline scorecard passed. Production VAPID public key and protected identity verified. Actual handset receipt needs permission and a device. |
| Redis | Optional relay. Two JVMs with real MongoDB and a Redis protocol emulator exchanged chat and matched four deliveries. Real Redis, TLS and distributed failover remain unverified. |

See [release evidence](RELEASE.md), [historical tests](TEST_RESULTS.md) and [architecture](ARCHITECTURE.md). The earlier full Maven run passed 26 tests. Later changes received targeted checks. No single all-green combined provider run is claimed.

## Features

### Live Match Centre

- Continuous T20 match simulation
- Real-time ball-by-ball updates
- Detailed batting and bowling scorecards
- Runs, wickets, overs and run-rate calculations
- Automatic innings and match transitions
- Persistent delivery history

### Real-Time Communication

- Native WebSocket connections
- Sequence-based event ordering
- Automatic reconnection
- Missed-delivery replay
- Duplicate-event prevention
- Live scoreboard and leaderboard synchronization

### Predictions and Leaderboard

Fans predict the number of runs scored in the next over.

| Prediction bucket | Runs |
|---|---|
| Low | 0–5 |
| Medium | 6–10 |
| High | 11+ |

| Prediction result | Points |
|---|---:|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect extreme | 0 |

Predictions lock on the first delivery, even a wide or no-ball. Each fan can submit one pick per eligible over. A started partial over is settled on actual runs including extras. An unplayed over is void.

### AI Integration

When configured and within quota, Groq supports these features.

- Context-aware cricket commentary
- Grounded match Q&A
- AI-assisted chat moderation
- Innings summaries
- Commentary validation against actual delivery outcomes
- Clearly identified factual fallback responses

### Authentication and Security

- User registration and login
- JWT-based authentication
- Fan and administrator roles
- Server-side authorization
- Persistent session management
- Secure session cookies
- Input validation and chat rate limiting
- Environment-based secret management

### Additional Features

- Progressive Web App support
- Offline application launch
- Voice-based match questions
- Wicket push notifications
- Responsive mobile and desktop layouts
- Compact MongoDB delivery storage
- Optional Redis broadcasting integration

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Java 21, Spring Boot |
| Database | MongoDB |
| Real-time communication | Native WebSockets |
| Authentication | JWT |
| AI provider | Groq |
| Distributed messaging | Redis (optional) |
| Build tools | Maven, npm |
| Containerization | Docker |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Database hosting | MongoDB Atlas |

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] -->|REST API| B[Spring Boot Backend]
    A <-->|WebSocket| C[Real-Time Hub]
    B --> D[Cricket Simulation Engine]
    D --> E[(MongoDB)]
    D --> C
    D --> F[Prediction Engine]
    F --> E
    F --> C
    D --> G[Groq AI Integration]
    G --> C
    B --> H[Authentication and Chat]
    H --> E
```

The backend generates cricket deliveries, persists events and broadcasts updates to connected clients. Sequence numbers support ordered event processing and reconnect recovery.

AI processing operates asynchronously, allowing the simulator to continue without waiting for provider responses.

Compact delivery storage reduces repeated data while preserving match history and API compatibility.

## Competition API contracts

Checked against the controllers, security rules and WebSocket handler at the application revision above. This is a source review of the supplied contracts. The separate signed-in competition brief was unavailable. The only valid match ID is `demo`. Use JSON and `Authorization: Bearer <token>` for authenticated calls. An authenticated account can use fan features. Only the admin role can control simulation.

| Method and path | Access | Request → response |
|---|---|---|
| `GET /api/health` | Public | `{"status":"ok"}` |
| `POST /api/auth/signup` | Public | `{email,password,name}` → `{token,user}` |
| `POST /api/auth/login` | Public | `{email,password}` → `{token,user}`. User fields are `id,name,email,role`. |
| `GET /api/matches` | Public | `{matches:[...]}` with sequence, cycle, innings, team frames, target, result and prediction window |
| `GET /api/matches/demo/balls?since=0` | Public | `{balls:[...],latest}` in ascending sequence, strictly after the cursor through the captured head. Use a recent cursor for routine reads. |
| `WS /ws?matchId=demo&since=0` | Public | Native WebSocket. Each delivery has `type: "ball"`, increasing integer `seq`, `cycle`, `innings`, `over`, `outcome`, `timestamp`, participants, commentary, source and post-delivery `state`. Missed deliveries precede new ones. |
| `POST /api/matches/demo/predictions` | Authenticated | `{innings,over,bucket}` → saved pick. Optional `cycle` protects against stale submissions. Use the server window and exactly `0-5`, `6-10` or `11+`. |
| `GET /api/matches/demo/leaderboard` | Public | Array of up to 50 cumulative standings with `_id,name,points` |
| `POST /api/matches/demo/chat` | Authenticated | `{text}` → saved message with `message`, name, timestamp and moderation source. Maximum 280 characters after trimming. |
| `POST /api/matches/demo/ask` | Authenticated | `{question}` → `{answer,source}`. Maximum 300 characters. |
| `POST /api/matches/demo/simulate` | Admin | `{action}` → snapshot. Use `pause`, `resume` or `step`. An empty body requests one step. Stepping requires a paused match. |

Additional routes under `/api/matches/demo` include authenticated `GET /predictions` for the latest 40 personal picks, public `GET /chat` for up to 50 messages, `GET /summaries?cycle=1`, public `GET /wickets` and authenticated `POST /wickets`. Browser refresh and logout use `POST /api/auth/refresh` and `POST /api/auth/logout` with credentials included and `X-KB-Session: 1`.

Typical errors include 400 for invalid input, 401 for missing or invalid authentication, 403 for insufficient authority, 409 for duplicates or a closed window, 422 for blocked chat and 429 for exceeding five accepted messages in ten seconds.

## AI usage log

This retrospective log describes development work recorded in the project history and runtime use of Groq. It is not a verbatim prompt transcript.

| Task | AI contribution | Checks and decisions |
|---|---|---|
| Development and design | ChatGPT / Codex generated and edited Java, React, UI styles, database logic, tests, deployment files and documentation. The project owner supplied requirements, approved the dashboard and reported failures. | The owner reported the IntelliJ Mockito failure. Codex corrected the multiline fixture and kept the assertions. See [679af34](https://github.com/anujkum9051/krikbuzz-live/commit/679af341f4f7cc1704b706101ff2ed740d9dceec). |
| Reliability and release | Codex investigated sequence recovery, reconnects and storage growth, implemented compact snapshots and assisted with deployment and verification. | Isolated round trips, restart checks and production mixed replay informed the rollout. Failed timing thresholds are reported above. See [release notes](RELEASE.md). |
| Commentary | Groq receives up to three delivery IDs and outcomes per batch. It writes sentences with player aliases. | Java checks the ID, roles and result, then substitutes the actual names. Only accepted new lines use `groq-line`. Historical `groq` openings, cached phrases and deterministic fallback lines are distinct. |
| Ask and recaps | Groq selects keys from Java-computed facts and ranks three highlights for a recap. | Java supplies the final numbers and names. Unsupported questions can be refused. A valid fact can still be irrelevant. |
| Moderation | Local filtering precedes Groq classification of chat as SAFE or BLOCK. | Blocked messages are rejected before storage or broadcast. A provider failure leaves local filtering in effect. |

The simulator, wickets, legal balls, prediction windows and points are deterministic application logic given the drawn outcomes. No LLM decides scores or awards. Questions and chat may be sent to Groq when enabled. Do not enter sensitive data. Browser speech recognition depends on the device and browser. The typed question field remains available.

## Reproduce the isolated checks

Use a dedicated local MongoDB on port 27017, Chrome, Java 21 and Node 24. These commands describe how to run the checks and do not imply that they ran on the documentation revision. From the repository root in PowerShell, use a clean shell without cloud credentials.

~~~powershell
mvn -f backend/pom.xml "-Drecovery.mongoPort=27017" package
npm --prefix tests ci
npm --prefix frontend ci
$env:VITE_API_URL = 'http://127.0.0.1:18085'
npm --prefix frontend run build
npm --prefix frontend run preview -- --port 5196 --strictPort
~~~

In a second terminal at the root run `node tests/isolated.mjs`. This starts test backend processes with disposable identities and a separate database. See [isolated runner](tests/isolated.mjs), [public contract checks](tests/public.mjs), [browser checks](tests/production.mjs) and [fan-out measurement](tests/fanout.mjs). Keep state-changing checks on local services. See [deployment instructions](DEPLOYMENT.md) for hosting considerations.

## Operational Considerations

- Free-tier backend hosting may experience cold starts.
- AI provider quotas may limit fresh commentary generation.
- Factual fallback commentary maintains match updates when AI services are unavailable.
- Strict delivery timing and WebSocket latency are not guaranteed under all hosting conditions.
- Redis integration requires a configured Redis service for distributed deployment.
- Push notifications and voice recognition depend on browser and device permissions.

## Documentation

| Document | Description |
|---|---|
| [Architecture](ARCHITECTURE.md) | Technical system design |
| [Deployment](DEPLOYMENT.md) | Hosting and configuration |
| [Walkthrough](WALKTHROUGH.md) | Project demonstration |
| [Test Results](TEST_RESULTS.md) | Verification evidence |
| [Requirements](REQUIREMENTS_CHECKLIST.md) | Competition requirements |
| [Release Notes](RELEASE.md) | Current release information |

## Developer

**Anuj Kumar**

Full Stack Developer

GitHub: [anujkum9051](https://github.com/anujkum9051)

---

Built for India AI Open with Java, Spring Boot, React, MongoDB and Groq AI.
