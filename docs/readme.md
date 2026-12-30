# CodeArena

**Practice. Compete. Improve. Get Hired.**

CodeArena is a cross-platform coding platform that combines programming practice, competitive programming contests, progress analytics, and organization-run recruitment assessments in one integrated system.

> **Status:** Specification finalized — ready for Milestone 1  
> **Platforms:** Android · iOS · Web  
> **Architecture:** Modular monolith with independent background workers  
> **Estimated Timeline:** ~16–20 weeks (phased solo development)

---

## Table of Contents

- [Product Overview](#product-overview)
- [User Roles](#user-roles)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Core Modules](#core-modules)
- [Project Structure](#project-structure)
- [Database Overview](#database-overview)
- [API Overview (`/api/v1`)](#api-overview-apiv1)
- [Real-Time Events (Socket.io)](#real-time-events-socketio)
- [Security & Reliability](#security--reliability)
- [Environment Variables](#environment-variables)
- [Local Development Setup](#local-development-setup)
- [Development Roadmap](#development-roadmap)
- [Git Workflow & Branching](#git-workflow--branching)
- [Deployment Architecture](#deployment-architecture)
- [Definition of Done](#definition-of-done)

---

## Product Overview

CodeArena brings two core areas into a single platform:

1. **Practice & Competitive Programming**
   - Coding problem library with search, difficulty, and topic filtering
   - Online code editor (Monaco Editor directly on web, embedded via WebView on mobile)
   - Isolated code execution and automatic evaluation via Judge0
   - Submission history, verdicts, runtime/memory metrics, and progress analytics
   - Timed contests and live leaderboards

2. **Recruitment & Assessments**
   - Recruiter and organization accounts
   - Timed coding assessments with server-controlled start/deadline timestamps
   - Secure, unique candidate invitation tokens
   - Automatic evaluation, candidate performance reports, and CSV export

---

## User Roles

Users can hold multiple roles via a `user_roles` relationship table (rather than a single hardcoded role column).

| Role | Responsibilities |
| :--- | :--- |
| **Student** | Practice problems, participate in contests, take assessments |
| **Developer** | Solve problems, track progress, maintain profile |
| **Recruiter** | Create assessments, invite candidates, evaluate reports |
| **Institution Admin** | Manage institution and its members |
| **Platform Admin** | Manage users, problems, organizations, and platform operations |

---

## Tech Stack

### Frontend

| Component | Technology |
| :--- | :--- |
| Mobile App (Android & iOS) | React Native + Expo |
| Student Web App | React Native Web |
| Admin / Recruiter Portal | Next.js |
| Language | TypeScript |
| Navigation | Expo Router |
| Styling | NativeWind / Tailwind CSS |
| State Management | Zustand |
| Server State / API | TanStack Query |
| Code Editor | Monaco Editor (`WebView` on mobile, direct on web) |
| Forms & Validation | React Hook Form + Zod |

### Backend & Infrastructure

| Component | Technology |
| :--- | :--- |
| Runtime & Framework | Node.js + Express.js |
| Language | TypeScript |
| Database & ORM | PostgreSQL + Prisma |
| Authentication | JWT access tokens + rotating refresh tokens |
| Validation | Zod |
| Cache & Queues | Redis + BullMQ |
| Real-Time | Socket.io |
| Code Execution | Judge0 (isolated sandbox) |
| File Storage | S3-compatible object storage |
| API Docs | Swagger / OpenAPI |
| Testing | Jest or Vitest + Supertest |
| Containers & CI/CD | Docker + GitHub Actions |

---

## System Architecture

CodeArena uses a **modular monolith with independent background workers**—keeping domain modules cleanly separated for future extraction without early microservices overhead.

```text
Clients (Android / iOS / Student Web / Recruiter & Admin Web)
        │
        ▼
Express API Gateway (REST /api/v1) + Socket.io Server
  ├── Auth · Users · Problems · Submissions · Execution
  ├── Contests · Assessments · Analytics · Notifications · Admin
        │
        ├──► PostgreSQL (Prisma ORM)
        ├──► S3-compatible Object Storage
        └──► Redis / BullMQ Queues
                  ├──► Execution Worker ──► Judge0 (Isolated Sandbox)
                  └──► Notification Worker (Email / Push)
```

### Code Execution Flow

1. User triggers **Run** (sample/custom input, debugging only) or **Submit** (official test cases, affects stats).
2. Express API validates the request, persists a `PENDING` submission record, and returns `202 Accepted`.
3. A job is enqueued in **BullMQ**.
4. The **Execution Worker** dispatches code to **Judge0**, evaluates results, and saves the verdict and per-test metrics in PostgreSQL.
5. **Socket.io** pushes live status (`submission:status`) and final verdict (`submission:completed`) updates to the user.

**Verdicts:** `Accepted` · `Wrong Answer` · `Time Limit Exceeded` · `Memory Limit Exceeded` · `Compilation Error` · `Runtime Error` · `Pending` · `Internal Error`

---

## Core Modules

1. **Authentication & User Management** — Registration, login, email verification, password reset, optional Google auth, profile & avatar, RBAC, refresh-token rotation, single/all-session logout.
2. **Problem Management** — Browse, search, filter by difficulty (`Easy`, `Medium`, `Hard`) and topics (`Arrays`, `Strings`, `Hashing`, `Sorting`, `Searching`, `Linked Lists`, `Trees`, `Graphs`, `Dynamic Programming`, `Greedy`, `Stack and Queue`, `Binary Search`), sample test cases, constraints, bookmarks, submission history.
3. **Code Editor** — Syntax highlighting, language switching (`C++`, `Java`, `Python`, `JavaScript` initially), run/submit, custom input, output/error panels, fullscreen mode, font sizing, dark/light themes, draft persistence. Mobile uses a validated JSON WebView bridge:
   ```json
   {
     "type": "RUN_CODE",
     "payload": {
       "language": "cpp",
       "sourceCode": "#include <iostream>",
       "stdin": "5"
     }
   }
   ```
4. **Code Execution & Evaluation** — Judge0-backed isolated execution separating `Run` from `Submit`.
5. **Submission Management** — History, verdicts, execution time, memory usage, language, timestamps, and permitted test-case results.
6. **Dashboard & Analytics** — Total solved, difficulty breakdown, acceptance rate, total submissions, streak, recent activity, topic-wise performance, contest & assessment history.
7. **Competitive Programming** — Contest listings, registration, schedules, contest-scoped problems, timed submissions, explicit scoring/tie-break rules (e.g., accepted count + penalty time), leaderboards, history.
8. **Recruitment & Assessments** — Organization management, team invites, assessment creation, candidate limits, secure invite tokens, server-enforced timers/attempts, auditable events, reports, CSV export.
9. **Notifications** — Real-time in-app updates via Socket.io and async email/push via BullMQ workers (invites, deadlines, contests, submissions, announcements).
10. **AI Assistance *(Later Phase)*** — Code explanation, error explanation, non-spoiling hints, weak-topic problem recommendations, learning plans, and performance summaries.

---

## Project Structure

Recommended monorepo layout (e.g., `pnpm` workspaces + Turborepo):

```text
CodeArena/
├── apps/
│   ├── api/                 # Express modular monolith (config, modules, middleware, queues, sockets)
│   │   └── src/
│   │       ├── config/      # database.ts, redis.ts, environment.ts, judge0.ts
│   │       ├── modules/     # auth, users, organizations, problems, submissions, execution,
│   │       │                # contests, assessments, analytics, notifications, admin
│   │       │                # (each: *.routes, *.controller, *.service, *.repository, *.schema)
│   │       ├── middleware/  # authenticate, authorize, validate, rateLimit, errorHandler
│   │       ├── queues/      # submission.queue.ts, notification.queue.ts
│   │       ├── sockets/     # socket.ts
│   │       ├── shared/      # errors, constants, types, utils
│   │       ├── app.ts
│   │       └── server.ts
│   ├── workers/             # Standalone BullMQ workers (execution, notification, analytics)
│   ├── mobile/              # React Native + Expo + Expo Router (+ React Native Web)
│   └── admin-web/           # Next.js Recruiter & Platform Admin Portal
├── packages/
│   ├── shared-types/        # Shared TypeScript interfaces & DTOs
│   ├── validation/          # Shared Zod schemas
│   ├── api-client/          # Shared API client helpers
│   └── config/              # Shared ESLint, Prettier, TypeScript configs
├── infrastructure/
│   ├── docker/              # Dockerfiles & compose setup
│   └── deployment/          # Deployment configs
└── docs/                    # Architecture, specs, and operational docs
```

---

## Database Overview

Designed for **PostgreSQL** with **Prisma ORM** using UUID primary keys, `created_at` / `updated_at` timestamps, query indexes, foreign-key deletion rules, and transactions for multi-record writes.

- **Core Tables:** `users`, `roles`, `user_roles`, `organizations`, `organization_members`, `problems`, `tags`, `problem_tags`, `test_cases`, `submissions`, `submission_results`, `contests`, `contest_problems`, `contest_participants`, `assessments`, `assessment_problems`, `assessment_invites`, `assessment_attempts`, `notifications`, `user_activity`.
- **Supporting Tables:** `refresh_tokens`, `contest_submission_entries`, `assessment_attempt_problems`, `assessment_answers`, `assessment_events`, `problem_versions`, `user_activity_events`, `audit_logs`, `achievements`, `user_achievements`, `notification_preferences`.
- **Key Constraints:**
  - Unique `users.email`, `roles.name`, and `(problem_id, tag_id)` on `problem_tags`.
  - No duplicate contest registrations per user or duplicate active assessment invites per candidate.
  - Submissions retain source code, language, and problem version.
  - Refresh tokens are stored as hashes, never raw strings.
  - Hidden test cases and reference solutions are strictly excluded from public APIs.
  - Assessment attempts store server-controlled `started_at` and `deadline_at` timestamps.

---

## API Overview (`/api/v1`)

| Domain | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| **Users** | `GET /users/me`, `PATCH /users/me`, `GET /users/:id`, `GET /users/:id/stats` |
| **Problems** | `GET /problems`, `GET /problems/:id`, `GET /problems/:id/test-cases/sample`, `POST /problems/:id/bookmark`, `DELETE /problems/:id/bookmark` |
| **Submissions** | `POST /submissions/run`, `POST /submissions`, `GET /submissions`, `GET /submissions/:id`, `GET /submissions/:id/results` |
| **Contests** | `GET /contests`, `GET /contests/:id`, `POST /contests/:id/register`, `GET /contests/:id/leaderboard` |
| **Assessments** | `POST /assessments`, `GET /assessments`, `GET /assessments/:id`, `POST /assessments/:id/invite`, `POST /assessments/:id/start`, `POST /assessments/:id/submit`, `GET /assessments/:id/reports` |
| **Analytics** | `GET /analytics/dashboard`, `GET /analytics/activity`, `GET /analytics/topics` |

### Standard Response Format

```json
// Success (use 202 Accepted when a submission is queued)
{
  "success": true,
  "message": "Submission created",
  "data": {
    "submissionId": "uuid",
    "status": "PENDING"
  }
}

// Error (consistent codes: 400, 401, 403, 404, 409, 429, 500)
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request"
  }
}
```

---

## Real-Time Events (Socket.io)

| Event | Purpose |
| :--- | :--- |
| `submission:status` | Pending / running status updates |
| `submission:completed` | Final evaluation verdict |
| `contest:leaderboard` | Live contest ranking updates |
| `notification:new` | Real-time user notifications |
| `assessment:started` | Assessment attempt started event |

All socket connections must be authenticated, and room subscriptions must be authorized server-side.

---

## Security & Reliability

- **Auth & Sessions:** Argon2id/bcrypt password hashing, short-lived JWT access tokens, rotating refresh tokens (revoked on logout), mobile `SecureStore`, and `HttpOnly` / `SameSite` secure cookies for web where appropriate.
- **Authorization:** Backend-enforced RBAC preventing cross-organization access or unauthorized problem/admin actions.
- **Application Security:** HTTPS, Zod input validation, rate limiting, parameterized queries via Prisma, strict CORS, request size limits, audit logs, protected invite tokens, restricted uploads, zero hidden test-case leakage.
- **Code Execution Isolation:** Never execute user code inside the Express API server. Run inside Judge0 with CPU, memory, time, process, filesystem, network, and concurrency limits.
- **Job Reliability:** Bounded retries with exponential backoff, timeouts, idempotent handling, terminal failure logging, and dead-letter strategy for infrastructure errors. Normal outcomes (`Wrong Answer`, `Compilation Error`) are never retried.

---

## Environment Variables

Copy `.env.example` to `.env` for local development (never commit `.env` files or secrets):

```env
NODE_ENV=development
PORT=5000

DATABASE_URL=
REDIS_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=

JUDGE0_BASE_URL=
JUDGE0_API_KEY=

GOOGLE_CLIENT_ID=
CORS_ORIGIN=
```

---

## Local Development Setup

> *Fill in exact script names once Milestone 1 scaffolding is committed.*

```bash
# 1. Clone the repository
git clone [https://github.com/](https://github.com/)<your-username>/CodeArena.git
cd CodeArena

# 2. Install dependencies
pnpm install

# 3. Configure environment variables
cp .env.example .env

# 4. Start PostgreSQL and Redis via Docker Compose
docker compose up -d

# 5. Run Prisma migrations
pnpm --filter api exec prisma migrate dev

# 6. Start apps in development mode
pnpm dev
```

---

## Development Roadmap

**Core vertical slice priority:**  
`Login → Browse Problem → Open Editor → Write Code → Run Code → Submit Code → Evaluate → Save Result → Update Dashboard`

| Phase | Milestone | Focus |
| :--- | :--- | :--- |
| 1 | Project Foundation | Monorepo, TypeScript, Expo, Next.js, Express, Postgres, Prisma, Redis, Docker Compose, CI |
| 2 | Database & Auth | Prisma schema/migrations, register/login, JWT + refresh rotation, RBAC, profile APIs, tests |
| 3 | Frontend Foundation | Expo Router, theme, reusable UI, auth screens, dashboard, profile, session persistence |
| 4 | Problem Management | Models, tags, CRUD/admin management, list/search/filter/pagination, sample cases, bookmarks |
| 5 | Code Editor | Monaco Editor (`WebView` on mobile, direct on web), language selector, drafts, I/O panels |
| 6 | Code Execution | Judge0 setup, `Run` vs `Submit`, official evaluation, verdicts, hidden test protection |
| 7 | Queues & Real-Time | BullMQ queues, execution & notification workers, retries, Socket.io live updates |
| 8 | Analytics & Progress | Solved counts, acceptance rate, streaks, topic breakdown, dashboard charts |
| 9 | Competitive Programming | Contests, registration, schedules, scoring/penalties, leaderboards, history |
| 10 | Recruitment & Assessments | Organizations, invites, server-enforced attempts, candidate reports, CSV export |
| 11 | AI Assistance *(Later)* | Code/error explanations, hints, recommendations, learning plans, rate limits |
| 12 | Testing & Deployment | Unit/integration/E2E tests, load & security checks, monitoring, production & store deploys |

### Sprint 1 Checklist

- [ ] Create CodeArena GitHub repository
- [ ] Initialize monorepo structure (`apps/`, `packages/`, `infrastructure/`, `docs/`)
- [ ] Configure TypeScript, ESLint, and Prettier
- [ ] Initialize Expo mobile app, Next.js admin portal, and Express API
- [ ] Set up PostgreSQL, Prisma ORM, and Redis via Docker Compose
- [ ] Configure environment variables and initial GitHub Actions workflow
- [ ] Verify all apps start and API connects to PostgreSQL and Redis

---

## Git Workflow & Branching

- **Main branches:** `main` (production) · `develop` (integration)
- **Feature branches:** `feature/authentication`, `feature/problem-management`, `feature/code-editor`, `feature/code-execution`, `feature/assessments`
- **Conventional commits:**
  ```bash
  feat: add user authentication
  feat: integrate Monaco editor
  feat: implement problem submission
  fix: resolve refresh token issue
  test: add submission service tests
  ```

---

## Deployment Architecture

| Component | Target Platform |
| :--- | :--- |
| Android / iOS | Google Play Store / Apple App Store |
| Student Web & Admin Portal | Vercel (or equivalent) |
| Express API & Workers | Docker-based hosting |
| PostgreSQL / Redis | Managed PostgreSQL / Managed Redis |
| Code Execution | Judge0 self-hosted (Linux VPS) or managed provider |
| File Storage | S3-compatible storage |
| CI/CD | GitHub Actions (`development` · `staging` · `production`) |

---

## Definition of Done

A feature is complete only when:
- Backend logic, frontend integration, input validation, and authorization are complete.
- Database constraints and error/loading/failure states are handled.
- Unit or integration tests are added.
- Documentation is updated and the feature is verified on its target platforms.