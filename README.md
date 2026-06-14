# QuizLive — Real-time Multiplayer Quiz Platform

A Kahoot-style multiplayer quiz platform built with the MERN stack, Socket.io, and Redis. Supports 100+ concurrent players per room, 20+ simultaneous rooms, and sub-120ms broadcast latency.

## Architecture

```
┌─────────────┐     REST (JWT)      ┌──────────────────┐
│  React SPA  │◄───────────────────►│  Express Server  │
│  (Vite)     │                     │  (Node.js)       │
│  Zustand    │     WebSocket       │                  │
│             │◄───────────────────►│  Socket.io       │
└─────────────┘                     │  (rooms/session) │
                                    └────────┬─────────┘
                                             │
                              ┌──────────────┼──────────────┐
                              ▼              ▼              ▼
                         ┌─────────┐   ┌──────────┐   ┌──────────┐
                         │ MongoDB │   │  Redis   │   │ Metrics  │
                         │ (persist│   │ ZADD/    │   │ P50/P95/ │
                         │  quizzes│   │ ZINCRBY/ │   │ P99      │
                         │  users, │   │ ZRANGE   │   │ endpoint │
                         │  history│   │ leaderbd │   │          │
                         └─────────┘   └──────────┘   └──────────┘
```

**Server-authoritative game state machine:** `LOBBY → QUESTION → SCORING → (next) → ENDED`

- All scoring, timing, and validation happen server-side
- Clients display only what the server broadcasts
- Redis sorted sets (`game:{sessionId}:leaderboard`) provide O(log N) rank queries
- Socket.io rooms isolate each game session

## Quick Start (Docker)

```bash
cd quiz-platform
cp .env.example .env
docker compose up --build
```

| Service  | URL                      |
|----------|--------------------------|
| Client   | http://localhost:5173    |
| API      | http://localhost:4000    |
| Metrics  | http://localhost:4000/api/metrics |

## Local Development

```bash
# Terminal 1 — Infrastructure
docker run -d -p 27017:27017 --name quiz-mongo mongo:7
docker run -d -p 6379:6379 --name quiz-redis redis:7-alpine

# Terminal 2 — Server
cd server
cp ../.env.example .env   # edit JWT_SECRET
npm install
npm run dev

# Terminal 3 — Client
cd client
npm install
npm run dev
```

## Usage Flow

1. **Host** signs up / logs in → creates a quiz → clicks "Host Game"
2. Host shares the **6-character join code** with players
3. Players go to `/join`, enter code + nickname
4. Host sees live player list, clicks **Start**
5. Questions broadcast simultaneously with server-side timer
6. Players submit answers; server validates timing + correctness
7. After timer (or all answers), scoring + leaderboard broadcast
8. Host clicks **Next** until final leaderboard

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/signup` | No | Register |
| POST | `/api/auth/login` | No | Login → JWT |
| GET | `/api/quizzes` | Yes | List my quizzes |
| POST | `/api/quizzes` | Yes | Create quiz |
| PUT | `/api/quizzes/:id` | Yes | Update quiz |
| DELETE | `/api/quizzes/:id` | Yes | Delete quiz |
| POST | `/api/sessions` | Yes | Create game session |
| GET | `/api/sessions/:joinCode` | No | Session info |
| GET | `/api/history/me?playerId=` | No | Player history |
| GET | `/api/metrics` | No | Latency percentiles |

## Socket.io Events

**Client → Server:** `host:create-session`, `host:start-game`, `host:next-question`, `host:end-game`, `player:join`, `player:submit-answer`

**Server → Client:** `lobby:player-joined`, `lobby:player-left`, `game:question`, `game:scoring`, `game:leaderboard-update`, `game:ended`

Every server event includes `serverTimestamp` for latency measurement.

## Latency Metrics

After running games or load tests, check:

```bash
curl http://localhost:4000/api/metrics
```

Example response:

```json
{
  "broadcastLatencyMs": {
    "sampleCount": 842,
    "p50": 2,
    "p95": 8,
    "p99": 15
  },
  "activeSessions": 3,
  "activePlayers": 127,
  "timestamp": 1718035200000
}
```

- **p50/p95/p99** — milliseconds from server emit start to completion (in-process broadcast time)
- **activeSessions** — rooms with in-memory game state machines
- **activePlayers** — connected socket count across all rooms
- Target: P99 < 120ms under 100-player load

## How to Load Test

### 1. Start the stack

```bash
docker compose up --build
```

### 2. Create a test session

```bash
cd artillery
node setup-session.js
# Copy the SESSION_ID from output
```

### 3. Start the game (host must click Start, or use Socket.io manually)

Open http://localhost:5173, log in, host the session, and click **Start Game** so the session accepts answers.

### 4. Run Artillery

```bash
cd artillery
npm install

# PowerShell
$env:SESSION_ID="<your-session-id>"
npm run loadtest

# Bash
SESSION_ID=<your-session-id> npm run loadtest
```

### 5. Read results

```bash
curl http://localhost:4000/api/metrics
```

The `artillery.yml` simulates players joining via WebSocket, waiting 2s, then submitting 3 answers each. At `arrivalRate: 10` for 60s, you get ~600 player connections across the run — use the metrics endpoint for P50/P95/P99 broadcast latencies.

For a true 100-player-in-one-room test, set `arrivalCount: 100` in a single phase:

```yaml
phases:
  - duration: 10
    arrivalCount: 100
    name: "100 players one room"
```

## Project Structure

```
quiz-platform/
├── client/          React + Vite + Tailwind + Zustand
├── server/          Express + Socket.io + Mongoose + ioredis
├── artillery/       Load test config + setup helper
├── docker-compose.yml
└── .env.example
```

## Environment Variables

See `.env.example` for all required variables:

- `JWT_SECRET` — signing key for auth tokens
- `MONGODB_URI` — MongoDB connection string
- `REDIS_URL` — Redis connection string
- `CLIENT_URL` — CORS origin for Express + Socket.io
- `VITE_API_URL` / `VITE_SOCKET_URL` — client build-time URLs
