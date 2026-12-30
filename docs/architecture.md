# CodeArena — System Architecture

**Architecture Style:** Modular Monolith + Independent Background Workers  
**Monorepo Tooling:** `pnpm` Workspaces + Turborepo  
**Primary Data Stores:** PostgreSQL (Prisma ORM) · Redis (Cache + BullMQ) · S3-Compatible Object Storage

---

## 1. High-Level System Context

CodeArena separates **client applications**, a **modular monolith REST + WebSocket API**, and **asynchronous background workers** that isolate untrusted code execution and I/O-heavy notifications.

```mermaid
flowchart TD
    subgraph Clients["Client Applications"]
        Mobile["Mobile App (React Native + Expo)"]
        StudentWeb["Student Web (React Native Web)"]
        AdminWeb["Admin & Recruiter Portal (Next.js)"]
    end

    subgraph Edge["API & Real-Time Layer (apps/api)"]
        API["Express.js REST API (/api/v1)"]
        WS["Socket.io Server (Auth + Rooms)"]
    end

    subgraph Data["Persistence & Queues"]
        PG[("PostgreSQL (Prisma ORM)")]
        Redis[("Redis (Cache & BullMQ)")]
        S3[("S3-Compatible Storage")]
    end

    subgraph Workers["Background Workers (apps/workers)"]
        ExecW["Execution Worker"]
        NotifW["Notification Worker"]
        AnalyticsW["Analytics Worker"]
    end

    Judge0["Judge0 Sandbox (Isolated Execution)"]
    MailPush["Email / Push Providers"]

    Mobile --> API
    StudentWeb --> API
    AdminWeb --> API

    Mobile <--> WS
    StudentWeb <--> WS
    AdminWeb <--> WS

    API --> PG
    API --> Redis
    API --> S3

    Redis --> ExecW
    Redis --> NotifW
    Redis --> AnalyticsW

    ExecW --> Judge0
    ExecW --> PG
    ExecW -.->|"Publish status / verdict"| Redis
    Redis -.->|"Adapter / PubSub"| WS

    NotifW --> MailPush
    NotifW --> PG
    AnalyticsW --> PG
```

---

## 2. Monorepo & Workspace Topology

```text
CodeArena/
├── apps/
│   ├── api/                 # Express modular monolith + Socket.io
│   │   └── src/
│   │       ├── config/      # database.ts, redis.ts, environment.ts, judge0.ts
│   │       ├── modules/     # auth, users, organizations, problems, submissions, execution,
│   │       │                # contests, assessments, analytics, notifications, admin
│   │       ├── middleware/  # authenticate, authorize, validate, rateLimit, errorHandler
│   │       ├── queues/      # submission.queue.ts, notification.queue.ts
│   │       ├── sockets/     # socket.ts
│   │       ├── shared/      # errors, constants, types, utils
│   │       ├── app.ts       # Express app wiring
│   │       └── server.ts    # HTTP + Socket.io server bootstrap
│   ├── workers/             # Standalone BullMQ consumers (execution, notification, analytics)
│   ├── mobile/              # React Native + Expo + Expo Router (+ React Native Web)
│   └── admin-web/           # Next.js Recruiter & Platform Admin Portal
├── packages/
│   ├── shared-types/        # Shared TypeScript interfaces & DTOs
│   ├── validation/          # Shared Zod schemas (API + WebView bridge)
│   ├── api-client/          # Shared HTTP/API client helpers
│   └── config/              # Shared ESLint, Prettier, TypeScript configs
├── infrastructure/
│   ├── docker/              # Dockerfiles & docker-compose.yml
│   └── deployment/          # Environment & deployment manifests
└── docs/                    # PRD, architecture, specs, agent instructions
```

---

## 3. Backend Modular Monolith (`apps/api`)

### 3.1 Module Structure Convention
Every domain module under `apps/api/src/modules/<name>/` follows a strict 5-file separation:

| File | Responsibility |
| :--- | :--- |
| `*.schema.ts` | Zod request/response validation schemas |
| `*.routes.ts` | Express router definitions, middleware attachment (`authenticate`, `authorize`, `validate`, `rateLimit`) |
| `*.controller.ts` | HTTP request/response mapping and standard envelope formatting |
| `*.service.ts` | Business logic, authorization checks, transactions, queue dispatching |
| `*.repository.ts` | Prisma data-access queries (no business rules or HTTP concerns) |

### 3.2 Domain Modules
- **`auth`**: Registration, login, email verification, password reset, Google OAuth, JWT issuance, hashed refresh-token rotation, session revocation.
- **`users`**: Profile management, avatar upload metadata, user stats.
- **`organizations`**: Organization CRUD, member management, cross-tenant boundary enforcement.
- **`problems`**: Problem catalog, search/filter/pagination, tags, sample test cases, bookmarks, versioning (`problem_versions`).
- **`submissions`**: `Run` vs `Submit` orchestration, `PENDING` persistence, `202 Accepted` response, history & permitted test-case results.
- **`execution`**: Judge0 adapter interface & result normalization (consumed by workers; never executes code in-process).
- **`contests`**: Contest schedules, registration, contest-scoped submissions, scoring/penalty calculation, leaderboards.
- **`assessments`**: Assessment setup, invite token lifecycle, server-controlled attempt timers (`started_at`, `deadline_at`), auditable events, reports & CSV export.
- **`analytics`**: Dashboard metrics, difficulty/topic breakdowns, streaks, activity feeds.
- **`notifications`**: In-app notification persistence, preferences, async dispatch triggers.
- **`admin`**: Platform-level moderation, problem/test-case management, audit logs.

---

## 4. Core Data & Execution Flows

### 4.1 Asynchronous Code Execution (`Run` & `Submit`)

```mermaid
sequenceDiagram
    participant C as Client (Mobile / Web)
    participant API as Express API (/api/v1)
    participant DB as PostgreSQL
    participant Q as Redis / BullMQ
    participant W as Execution Worker
    participant J0 as Judge0 Sandbox
    participant WS as Socket.io Server

    C->>API: POST /submissions (or /submissions/run)
    API->>API: Validate payload with Zod & check auth
    API->>DB: Insert submission (status = PENDING)
    API->>Q: Enqueue execution job (submissionId)
    API-->>C: 202 Accepted { submissionId, status: "PENDING" }

    Q->>W: Deliver job
    W->>WS: Emit submission:status (RUNNING)
    WS-->>C: Push submission:status
    W->>J0: Dispatch code + test cases (sandboxed)
    J0-->>W: Return stdout, stderr, time, memory, status
    W->>DB: Save verdict & submission_results (tx)
    W->>WS: Emit submission:completed (verdict & metrics)
    WS-->>C: Push submission:completed
```

#### Key Execution Rules
- **Isolation:** User code is **never** executed inside `apps/api`. Judge0 enforces CPU, memory, wall-time, process count, filesystem, and network limits.
- **`Run` vs `Submit`:** `Run` executes against sample or custom `stdin` for debugging and does not alter analytics, streaks, contest scores, or assessment results. `Submit` evaluates against official (including hidden) test cases.
- **Retry Policy:** BullMQ retries with exponential backoff + DLQ apply **only** to infrastructure/transient errors (e.g., Judge0 unreachable, network timeout). Normal verdicts (`Wrong Answer`, `Compilation Error`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Runtime Error`) are terminal and never retried.

### 4.2 Authentication & Refresh Token Rotation
1. Passwords are hashed with **Argon2id** (or bcrypt).
2. Login issues a short-lived **JWT access token** and a **refresh token**.
3. The raw refresh token is returned to the client (stored in `SecureStore` on mobile or `HttpOnly` / `SameSite` secure cookie on web where appropriate), while **only its cryptographic hash** is stored in `refresh_tokens`.
4. `POST /auth/refresh` validates the presented token hash, revokes the old token, and issues a rotated pair. Reuse of a revoked token invalidates the session family.

### 4.3 Mobile Code Editor Bridge
To maintain parity between web and mobile:
- **Web (`CodeEditor.web.tsx`):** Renders `@monaco-editor/react` directly.
- **Mobile (`CodeEditor.native.tsx`):** Embeds Monaco inside a `WebView` and communicates exclusively via a **Zod-validated JSON bridge** (`packages/validation`):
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

---

## 5. Real-Time Architecture (Socket.io)

- **Authentication:** Socket connections must present a valid JWT during handshake; unauthenticated sockets are rejected.
- **Authorization:** Room joins (e.g., `user:<id>`, `submission:<id>`, `contest:<id>`, `assessment:<id>`) are verified server-side against ownership, contest registration, or organization membership.
- **Cross-Process Delivery:** `apps/workers` communicates completion/status events to `apps/api` Socket.io via Redis Pub/Sub (or BullMQ queue events / Socket.io Redis adapter) so workers remain stateless and horizontally scalable.

| Event | Room Scope | Trigger |
| :--- | :--- | :--- |
| `submission:status` | `submission:<id>` / `user:<id>` | Worker picks up job (`RUNNING`) |
| `submission:completed` | `submission:<id>` / `user:<id>` | Worker persists final verdict |
| `contest:leaderboard` | `contest:<id>` | Contest submission accepted / scored |
| `notification:new` | `user:<id>` | New in-app notification created |
| `assessment:started` | `assessment:<id>` / `user:<id>` | Candidate starts timed attempt |

---

## 6. Database Architecture (PostgreSQL + Prisma)

- **Primary Keys & Timestamps:** UUID primary keys across all tables with `created_at` and `updated_at`.
- **Core Tables:** `users`, `roles`, `user_roles`, `organizations`, `organization_members`, `problems`, `tags`, `problem_tags`, `test_cases`, `submissions`, `submission_results`, `contests`, `contest_problems`, `contest_participants`, `assessments`, `assessment_problems`, `assessment_invites`, `assessment_attempts`, `notifications`, `user_activity`.
- **Supporting Tables:** `refresh_tokens`, `contest_submission_entries`, `assessment_attempt_problems`, `assessment_answers`, `assessment_events`, `problem_versions`, `user_activity_events`, `audit_logs`, `achievements`, `user_achievements`, `notification_preferences`.
- **Critical Integrity Constraints:**
  - Unique `users.email`, `roles.name`, and `(problem_id, tag_id)`.
  - Unique constraint preventing duplicate contest registrations per user and duplicate active assessment invites per candidate.
  - Submissions snapshot `source_code`, `language`, and `problem_version_id` for auditability.
  - `assessment_attempts` store server-controlled `started_at` and `deadline_at` timestamps; submissions after `deadline_at` are rejected server-side.
  - Multi-record state transitions (e.g., submission verdict + user stats + contest leaderboard update) run inside Prisma transactions.

---

## 7. Security & Trust Boundaries

1. **API Gateway Boundary:** Rate limiting, strict CORS (`CORS_ORIGIN`), request size caps, and Zod schema validation on all inputs.
2. **RBAC & Multi-Tenancy Boundary:** `authorize` middleware checks `user_roles` and organization membership (`organization_members`) on every protected route—preventing cross-organization data access.
3. **Hidden Test-Case Boundary:** `test_cases` marked hidden and reference solutions are never serialized in public problem/submission endpoints.
4. **Execution Sandbox Boundary:** Judge0 runs in an isolated container/VPS environment with no access to CodeArena's PostgreSQL, Redis, or internal network.

---

## 8. Deployment Topology

| Component | Target Environment | Notes |
| :--- | :--- | :--- |
| **Android / iOS** | Google Play Store / Apple App Store | Expo EAS builds |
| **Student Web & Admin Portal** | Vercel (or equivalent) | Static/SSR Next.js & RNW |
| **Express API (`apps/api`)** | Docker container host | Stateless behind HTTPS load balancer |
| **Workers (`apps/workers`)** | Docker container host | Independently scalable BullMQ consumers |
| **PostgreSQL & Redis** | Managed PostgreSQL / Managed Redis | Automated backups & TLS |
| **Judge0** | Linux VPS (self-hosted) or managed provider | Isolated network, cgroup/sandbox limits |
| **Object Storage** | S3-compatible bucket | Avatars & restricted uploads |
| **CI/CD** | GitHub Actions | Lint, `tsc --noEmit`, tests, Docker build (`development` · `staging` · `production`) |
