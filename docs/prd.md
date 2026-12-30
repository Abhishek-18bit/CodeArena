# CodeArena — Product Requirements Document (PRD)

**Tagline:** Practice. Compete. Improve. Get Hired.  
**Status:** Specification Finalized — Ready for Milestone 1  
**Platforms:** Android · iOS · Web (Student Web + Recruiter/Admin Web)  
**Architecture:** Modular Monolith + Independent Background Workers  
**Estimated Timeline:** ~16–20 weeks (phased solo development)

---

## 1. Executive Summary

CodeArena is a cross-platform coding platform that unifies **programming practice & competitive programming** with **organization-run recruitment assessments** in a single integrated system.

Students and developers can browse problems, write and test code in an integrated Monaco editor, receive isolated Judge0 execution verdicts in real time, track analytics, and compete in timed contests. Recruiters and institutions can create organizations, invite candidates with secure tokens, administer server-timed coding assessments, and export evaluation reports.

---

## 2. Goals & Non-Goals

### 2.1 Goals
- Deliver a seamless cross-platform coding experience across **Android**, **iOS**, **Student Web** (React Native + Expo + React Native Web), and **Recruiter/Admin Web** (Next.js).
- Separate **debugging runs** (`Run` on sample/custom input) from **official submissions** (`Submit` against hidden test cases that affect stats, contests, and assessments).
- Guarantee safe, isolated code execution via **BullMQ → Execution Worker → Judge0**—never executing user code inside the Express API server.
- Provide real-time submission status, verdict updates, notifications, and contest leaderboards via **Socket.io**.
- Support multi-role access control (`user_roles` join table) and multi-organization recruitment workflows with strict tenant isolation.
- Maintain a clean **modular monolith** (`apps/api`) so domain modules stay decoupled without premature microservices overhead.

### 2.2 Non-Goals (Current Scope)
- Microservices architecture or per-module independent databases.
- Executing untrusted user code inside Node.js/Express API processes.
- AI assistance in initial milestones (deferred to Phase 11).
- Live video proctoring or browser-lockdown DRM (assessments rely on server-controlled timers, invite tokens, and auditable event logging).

---

## 3. User Roles & Permissions (RBAC)

Users can hold **multiple roles simultaneously** via a `user_roles` join table rather than a single hardcoded role column.

| Role | Primary Responsibilities | Key Capabilities |
| :--- | :--- | :--- |
| **Student** | Practice problems, compete in contests, take assessments | Browse/solve problems, run/submit code, bookmark problems, view personal stats, register for contests, take invited assessments |
| **Developer** | Solve problems, track progress, maintain profile | Same core practice/contest capabilities as Student, plus public/developer profile maintenance |
| **Recruiter** | Run hiring assessments for an organization | Manage organization assessments, invite candidates, view candidate reports, export CSV results |
| **Institution Admin** | Manage an organization/institution | Manage institution profile, team members, and organization-scoped assessments |
| **Platform Admin** | Operate and moderate the platform | Manage users, roles, organizations, problems, test cases, contests, and platform-wide operations |

---

## 4. Core User Journeys

### 4.1 Primary Vertical Slice (Core MVP Priority)
```text
Login → Browse Problem → Open Editor → Write Code → Run Code → Submit Code → Evaluate → Save Result → Update Dashboard
```
1. User registers or logs in and receives a short-lived JWT access token + rotating refresh token.
2. User browses/searches/filters the problem library and opens a problem.
3. User writes code in the Monaco Editor (`CodeEditor.web.tsx` on web, `CodeEditor.native.tsx` via WebView on mobile).
4. User clicks **Run** to test against sample or custom `stdin` (non-graded).
5. User clicks **Submit**; API creates a `PENDING` submission, enqueues a BullMQ job, and returns `202 Accepted`.
6. Execution Worker sends code to Judge0, records verdict + per-test metrics in PostgreSQL, and emits `submission:status` / `submission:completed` via Socket.io.
7. User's dashboard analytics, streaks, and topic metrics update accordingly.

### 4.2 Competitive Programming Flow
1. User views upcoming/active contests and registers (`POST /contests/:id/register`, unique per user).
2. During the active contest window, user submits solutions to contest-scoped problems.
3. Submissions are scored using explicit contest rules (e.g., accepted count + penalty time) and broadcast to live leaderboards (`contest:leaderboard`).

### 4.3 Recruitment Assessment Flow
1. Recruiter/Institution Admin creates an assessment under their organization and attaches problems.
2. Recruiter sends secure, unique candidate invite tokens (no duplicate active invites per candidate).
3. Candidate starts the assessment (`POST /assessments/:id/start`); the server records `started_at` and `deadline_at` (`assessment:started`).
4. Candidate submits solutions before `deadline_at`; auditable events are logged.
5. Recruiter views automatic evaluation reports and exports results as CSV.

---

## 5. Functional Requirements

### 5.1 Authentication & User Management (`FR-AUTH`) — *Phase 2*
- **FR-AUTH-01:** Email/password registration and login with Argon2id or bcrypt password hashing.
- **FR-AUTH-02:** Email verification and password reset (`forgot-password`, `reset-password`) flows.
- **FR-AUTH-03:** Optional Google OAuth sign-in (`GOOGLE_CLIENT_ID`).
- **FR-AUTH-04:** Short-lived JWT access tokens + rotating refresh tokens stored **only as hashes** in `refresh_tokens`.
- **FR-AUTH-05:** Single-session logout and all-session logout (revoking refresh tokens).
- **FR-AUTH-06:** Profile viewing/editing (`GET /users/me`, `PATCH /users/me`, `GET /users/:id`) including avatar upload via S3-compatible storage.
- **FR-AUTH-07:** Multi-role RBAC enforcement via `roles` and `user_roles`.

### 5.2 Problem Management (`FR-PROB`) — *Phase 4*
- **FR-PROB-01:** Browse, search, paginate, and filter problems by difficulty (`Easy`, `Medium`, `Hard`) and topics (`Arrays`, `Strings`, `Hashing`, `Sorting`, `Searching`, `Linked Lists`, `Trees`, `Graphs`, `Dynamic Programming`, `Greedy`, `Stack and Queue`, `Binary Search`).
- **FR-PROB-02:** View problem statement, constraints, sample test cases (`GET /problems/:id/test-cases/sample`), and user's submission history.
- **FR-PROB-03:** Bookmark and unbookmark problems (`POST/DELETE /problems/:id/bookmark`).
- **FR-PROB-04:** Admin problem CRUD and problem versioning (`problem_versions`).
- **FR-PROB-05:** Strict exclusion of hidden test cases and reference solutions from all public API responses.

### 5.3 Code Editor (`FR-EDIT`) — *Phase 5*
- **FR-EDIT-01:** Support `C++`, `Java`, `Python`, and `JavaScript` initially with syntax highlighting and language switching.
- **FR-EDIT-02:** Platform-split implementation: `@monaco-editor/react` (`CodeEditor.web.tsx`) on web and WebView (`CodeEditor.native.tsx`) on mobile.
- **FR-EDIT-03:** Mobile WebView communication must use a Zod-validated JSON bridge, e.g.:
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
- **FR-EDIT-04:** Support custom input (`stdin`), output/error panels, fullscreen mode, font sizing, dark/light themes, and local draft persistence.

### 5.4 Code Execution & Submission Management (`FR-EXEC` / `FR-SUB`) — *Phases 6–7*
- **FR-EXEC-01:** Separate `POST /submissions/run` (sample/custom input, debugging only) from `POST /submissions` (official hidden + sample evaluation, persists stats).
- **FR-EXEC-02:** Persist `PENDING` submission record with source code, language, and problem version, enqueue BullMQ job, and return HTTP `202 Accepted`.
- **FR-EXEC-03:** Execution Worker dispatches code to Judge0 via an adapter interface with enforced CPU, memory, time, process, filesystem, network, and concurrency limits.
- **FR-EXEC-04:** Support verdicts: `Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Compilation Error`, `Runtime Error`, `Pending`, `Internal Error`.
- **FR-SUB-01:** View submission history (`GET /submissions`), details (`GET /submissions/:id`), and permitted per-test-case results (`GET /submissions/:id/results`) with runtime and memory metrics.

### 5.5 Dashboard & Analytics (`FR-DASH`) — *Phase 8*
- **FR-DASH-01:** Dashboard summary (`GET /analytics/dashboard`): total solved, difficulty breakdown (`Easy`/`Medium`/`Hard`), acceptance rate, total submissions, and active streak.
- **FR-DASH-02:** Activity timeline (`GET /analytics/activity`) backed by `user_activity` and `user_activity_events`.
- **FR-DASH-03:** Topic-wise performance breakdown (`GET /analytics/topics`) and contest/assessment history.

### 5.6 Competitive Programming (`FR-CONT`) — *Phase 9*
- **FR-CONT-01:** List and inspect contests (`GET /contests`, `GET /contests/:id`) with schedules and contest-scoped problems.
- **FR-CONT-02:** Register for contests (`POST /contests/:id/register`), enforcing one registration per user per contest.
- **FR-CONT-03:** Timed contest submissions evaluated with explicit scoring and tie-break rules (e.g., accepted count + penalty time).
- **FR-CONT-04:** Live contest leaderboard (`GET /contests/:id/leaderboard`) pushed via `contest:leaderboard` Socket.io event.

### 5.7 Recruitment & Assessments (`FR-ASSESS`) — *Phase 10*
- **FR-ASSESS-01:** Organization management (`organizations`, `organization_members`) with strict cross-organization access isolation.
- **FR-ASSESS-02:** Create/manage assessments (`POST /assessments`, `GET /assessments`, `GET /assessments/:id`) with problem sets and candidate limits.
- **FR-ASSESS-03:** Send unique, secure candidate invite tokens (`POST /assessments/:id/invite`) preventing duplicate active invites per candidate.
- **FR-ASSESS-04:** Server-enforced attempt lifecycle (`POST /assessments/:id/start`, `POST /assessments/:id/submit`) with server-controlled `started_at` and `deadline_at` timestamps and auditable `assessment_events`.
- **FR-ASSESS-05:** Automatic evaluation reports (`GET /assessments/:id/reports`) and CSV export for recruiters.

### 5.8 Notifications (`FR-NOTIF`) — *Phase 7+*
- **FR-NOTIF-01:** Real-time in-app notifications via Socket.io (`notification:new`).
- **FR-NOTIF-02:** Asynchronous email and push delivery via BullMQ Notification Worker for invites, deadlines, contest reminders, submission updates, and announcements, respecting `notification_preferences`.

### 5.9 AI Assistance (`FR-AI`) — *Phase 11 (Later Phase)*
- **FR-AI-01:** Code explanation, error explanation, and non-spoiling hints.
- **FR-AI-02:** Weak-topic problem recommendations, learning plans, and performance summaries with rate limiting.

---

## 6. Non-Functional Requirements

### 6.1 Security
- **Validation:** All API payloads, query params, and WebView bridge messages validated with **Zod**.
- **Transport & Headers:** HTTPS in production, strict CORS (`CORS_ORIGIN`), request size limits, and rate limiting on auth and submission endpoints.
- **Token Storage:** Mobile uses `SecureStore`; web uses `HttpOnly` / `SameSite` secure cookies where appropriate; refresh tokens hashed in DB.
- **Database Safety:** Parameterized queries via Prisma ORM, UUID primary keys, transactions for multi-record writes, and `audit_logs` for sensitive actions.
- **Data Protection:** Zero leakage of hidden test cases, reference solutions, or cross-organization assessment data.

### 6.2 Reliability & Fault Tolerance
- **Job Processing:** BullMQ jobs use bounded retries with exponential backoff, execution timeouts, idempotent handlers, and a dead-letter strategy for infrastructure failures.
- **No Retry on User Errors:** Normal evaluation outcomes (`Wrong Answer`, `Compilation Error`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Runtime Error`) must **never** be retried.
- **Real-Time Auth:** All Socket.io connections must be authenticated, and room subscriptions (user, submission, contest, assessment) must be authorized server-side.

### 6.3 API & Response Standards
- All REST endpoints live under `/api/v1` and are documented with Swagger/OpenAPI.
- Standard JSON response envelopes:
  - **Success** (use `202 Accepted` for queued submissions):
    ```json
    {
      "success": true,
      "message": "Submission created",
      "data": { "submissionId": "uuid", "status": "PENDING" }
    }
    ```
  - **Error** (`400`, `401`, `403`, `404`, `409`, `429`, `500`):
    ```json
    {
      "success": false,
      "error": { "code": "VALIDATION_ERROR", "message": "Invalid request" }
    }
    ```

### 6.4 Real-Time Events (Socket.io)
| Event | Direction | Purpose |
| :--- | :--- | :--- |
| `submission:status` | Server → Client | Pending / running status updates |
| `submission:completed` | Server → Client | Final evaluation verdict & metrics |
| `contest:leaderboard` | Server → Client | Live contest ranking updates |
| `notification:new` | Server → Client | Real-time user notifications |
| `assessment:started` | Server → Client | Assessment attempt started confirmation |

---

## 7. Technical Architecture & Monorepo Layout

- **Monorepo:** `pnpm` workspaces + Turborepo.
- **Apps:**
  - `apps/api`: Express modular monolith (`config/`, `modules/<name>/` with `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.schema.ts`, `middleware/`, `queues/`, `sockets/`, `shared/`).
  - `apps/workers`: Standalone BullMQ consumers (`execution`, `notification`, `analytics`).
  - `apps/mobile`: React Native + Expo + Expo Router + NativeWind + Zustand + TanStack Query (+ React Native Web).
  - `apps/admin-web`: Next.js + TypeScript + Tailwind CSS (Recruiter & Platform Admin Portal).
- **Packages:** `packages/shared-types`, `packages/validation`, `packages/api-client`, `packages/config`.
- **Infrastructure:** PostgreSQL (Prisma ORM), Redis (cache + BullMQ), Judge0 (isolated sandbox), S3-compatible storage, Docker Compose, GitHub Actions.

---

## 8. Release Roadmap

| Phase | Milestone | Key Deliverables |
| :--- | :--- | :--- |
| 1 | Project Foundation | Monorepo, TypeScript, Expo, Next.js, Express, Postgres, Prisma, Redis, Docker Compose, CI |
| 2 | Database & Auth | Prisma schema/migrations, register/login, JWT + refresh rotation, RBAC, profile APIs, tests |
| 3 | Frontend Foundation | Expo Router, theme, reusable UI, auth screens, dashboard, profile, session persistence |
| 4 | Problem Management | Models, tags, CRUD/admin management, list/search/filter/pagination, sample cases, bookmarks |
| 5 | Code Editor | Monaco Editor (`WebView` on mobile, direct on web), language selector, drafts, I/O panels |
| 6 | Code Execution | Judge0 adapter, `Run` vs `Submit`, official evaluation, verdicts, hidden test protection |
| 7 | Queues & Real-Time | BullMQ queues, execution & notification workers, retries, Socket.io live updates |
| 8 | Analytics & Progress | Solved counts, acceptance rate, streaks, topic breakdown, dashboard charts |
| 9 | Competitive Programming | Contests, registration, schedules, scoring/penalties, leaderboards, history |
| 10 | Recruitment & Assessments | Organizations, invites, server-enforced attempts, candidate reports, CSV export |
| 11 | AI Assistance *(Later)* | Code/error explanations, hints, recommendations, learning plans, rate limits |
| 12 | Testing & Deployment | Unit/integration/E2E tests, load & security checks, monitoring, production & store deploys |

---

## 9. Definition of Done

A feature is complete only when:
1. Backend logic, frontend integration, Zod input validation, and RBAC/tenant authorization are complete.
2. Database constraints and loading/error/failure states are handled.
3. Unit or integration tests (Jest/Vitest + Supertest) are added and passing, and TypeScript compiles cleanly (`tsc --noEmit`).
4. Documentation is updated and the feature is verified on its target platforms (Android, iOS, Student Web, and/or Admin Web).

---

## 10. Open Decisions (To Finalize in Relevant Milestones)
- **Judge0 Hosting:** Self-hosted Linux VPS vs. managed Judge0 provider (Phase 6).
- **Object Storage & Email/Push Providers:** Specific S3-compatible provider and transactional email/push service (Phase 2 / Phase 7).
- **Contest Tie-Break Formula:** Exact penalty minutes per wrong submission (Phase 9).
- **Prisma Package Location:** Whether Prisma schema/client lives in `apps/api` or a shared `packages/database` package consumed by both `apps/api` and `apps/workers` (Phase 1–2).
