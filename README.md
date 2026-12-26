# 🏏 Krikbuzz Live

A real-time cricket match centre featuring continuous T20 simulation, live scorecards, interactive predictions, fan chat and AI-powered cricket insights.

Built for **India AI Open — Round 2**.

[![Live Demo](https://img.shields.io/badge/Live-Demo-success)](https://krikbuzz-live-sable.vercel.app)
![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-green)
![React](https://img.shields.io/badge/React-Frontend-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-green)

## Live Demo

- **Application:** https://krikbuzz-live-sable.vercel.app
- **Backend:** https://krikbuzz-live-saka.onrender.com
- **Health Check:** https://krikbuzz-live-saka.onrender.com/api/health

## Overview

Krikbuzz Live delivers an interactive cricket viewing experience through continuously simulated T20 matches between Mumbai Tide and Delhi Falcons.

Fans can follow live scores, predict upcoming overs, compete on leaderboards, participate in discussions and ask AI-powered questions grounded in actual match statistics.

All match events are simulated. The application does not depend on external live cricket feeds.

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

Predictions are locked when the target over begins. Each fan can submit one prediction per eligible over.

### AI Integration

Powered by Groq:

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
- Redis broadcasting integration

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Java 21, Spring Boot |
| Database | MongoDB |
| Real-time communication | Native WebSockets |
| Authentication | JWT |
| AI provider | Groq |
| Distributed messaging | Redis |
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

## API Reference

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register a fan |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/refresh` | Refresh session |
| POST | `/api/auth/logout` | End session |

### Match and Fan Features

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend health |
| GET | `/api/matches` | Match information |
| GET | `/api/matches/demo/balls?since=0` | Delivery history |
| GET | `/api/matches/demo/predictions` | Fan predictions |
| POST | `/api/matches/demo/predictions` | Submit prediction |
| GET | `/api/matches/demo/leaderboard` | Leaderboard |
| GET | `/api/matches/demo/chat` | Recent messages |
| POST | `/api/matches/demo/chat` | Send message |
| POST | `/api/matches/demo/ask` | Ask a match question |
| GET | `/api/matches/demo/summaries` | Innings summaries |
| POST | `/api/matches/demo/simulate` | Admin simulation control |

### WebSocket

```text
/ws?matchId=demo&since=<sequence>
```

The WebSocket connection supports live deliveries, commentary, chat, leaderboard updates and replay of missed events.

Protected endpoints require authentication.

## Local Development

### Prerequisites

- Java 21
- Maven 3.9+
- Node.js 24
- MongoDB
- Git

### 1. Clone the repository

```bash
git clone https://github.com/anujkum9051/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Configure the backend

Use `backend/.env.example` as a reference and configure the required environment variables in your shell or IDE.

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection |
| `JWT_SECRET` | Authentication signing secret |
| `FRONTEND_URL` | Allowed frontend origin |
| `GROQ_API_KEY` | AI provider access |
| `GROQ_MODEL` | AI model configuration |
| `ADMIN_EMAIL` | Administrator account |
| `ADMIN_PASSWORD` | Administrator password |
| `VAPID_JWK` | Push notification configuration |
| `VAPID_CONTACT` | Push notification contact |

AI, administrator and push notification configuration are optional for basic fan-mode development.

Never commit credentials or expose backend secrets through frontend environment variables.

### 3. Start the backend

```bash
mvn -f backend/pom.xml spring-boot:run
```

Backend URL:

```text
http://localhost:8080
```

### 4. Start the frontend

```bash
cd frontend
npm ci
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

Configure `VITE_API_URL` with the appropriate backend origin.

### 5. Production build

```bash
npm run build
```

## Docker Setup

Docker Compose configuration is provided for portable development.

```bash
docker compose up --build -d
```

To stop the services:

```bash
docker compose down
```

## Deployment

The application uses the following cloud infrastructure:

- **Vercel:** React frontend
- **Render:** Spring Boot backend
- **MongoDB Atlas:** Persistent database
- **Groq:** AI services

Deployment configuration and environment variables are documented in [DEPLOYMENT.md](DEPLOYMENT.md).

## Testing and Quality Assurance

The project includes backend unit tests, integration checks, WebSocket performance tests and frontend build verification.

Previous verification results include:

- 26 passing Java tests
- Successful frontend production build
- 50 simultaneous WebSocket clients
- 10,800 received messages with no missing or duplicate messages
- Ordered reconnect replay verification
- Authentication and prediction verification
- PWA installation and offline launch verification

These results relate to the tested application revisions. Detailed measurements and release-specific verification are available in the project documentation.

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
