# CodeArena — Complete System Architecture, Feature Catalog & AI Context Guide

> **Purpose of this document:** Complete end-to-end reference of **CodeArena** covering product features, tech stack, monorepo structure, database schema, REST & WebSocket APIs, background workers, security invariants, UI conventions, and an **AI Onboarding Guide** so any AI model or developer can immediately understand and extend this repository accurately.

---

## 1. Product Overview

**CodeArena** (*Practice. Compete. Improve. Get Hired.*) is a full-stack coding practice, competitive programming, classroom LMS, live interviewing, and enterprise technical recruitment platform.

### Architecture Style
CodeArena uses a **Modular Monolith API + Standalone Background Workers** inside a **`pnpm` + Turborepo** TypeScript monorepo:
- **Clients:**
  - `apps/mobile` (`@codearena/mobile`): Student Web App + Android/iOS Mobile App built with Expo & React Native Web.
  - `apps/admin-web` (`@codearena/admin-web`): Enterprise Recruiter & Platform Admin Portal built with Next.js App Router.
- **API & Real-Time Gateway (`apps/api`):** Express.js modular monolith exposing `/api/v1/*` REST APIs + Socket.io server.
- **Asynchronous Workers (`apps/workers`):** Standalone BullMQ consumers (`execution.worker.ts`, `notification.worker.ts`) communicating back to `apps/api` sockets via Redis Pub/Sub (`codearena:realtime`).
- **Data & Infrastructure:** PostgreSQL (Supabase) via Prisma ORM, Redis (Upstash TLS or local Docker), Judge0 (with local sandbox fallback in dev), and OpenAI-compatible AI endpoint (with deterministic static/offline fallbacks).

---

## 2. Exact Tech Stack

### Workspace & Tooling
| Layer | Technology |
| :--- | :--- |
| Monorepo & Task Runner | `pnpm@9.15.0` workspaces + `turbo@^2.4.4` |
| Language | `typescript@^5.7.3` |
| Formatting | `prettier@^3.4.2` |

### Frontend
| App | Technologies |
| :--- | :--- |
| Student Web & Mobile (`apps/mobile`) | React `18.3.1`, React Native `0.76.7`, Expo `~52.0.35`, Expo Router `~4.0.17`, React Native Web `~0.19.13`, Zustand `^5.1.1`, TanStack Query `^5.108.11`, React Hook Form `^7.94.0`, `@hookform/resolvers`, `@monaco-editor/react@^4.7.0`, `react-native-webview@^17.2.0`, `expo-secure-store`, `socket.io-client@^4.8.4`. **Styling:** React Native `StyleSheet` + shared tokens in `apps/mobile/src/theme/tokens.ts` (note: do *not* assume NativeWind/Tailwind classes in `apps/mobile`). |
| Admin & Recruiter Portal (`apps/admin-web`) | Next.js `^15.1.7`, React `^19.0.0`, `@codearena/api-client`, `@codearena/shared-types`. **Styling:** Dedicated dark enterprise CSS design system in `apps/admin-web/src/app/globals.css`. |

### Backend & Workers
| App | Technologies |
| :--- | :--- |
| API Server (`apps/api`) | Node.js, Express `^4.21.2`, Prisma ORM (`@prisma/client@^6.3.1`), `jsonwebtoken@^9.0.3`, `bcryptjs@^3.0.3`, `bullmq@^5.41.2`, `ioredis@^5.5.0`, `socket.io@^4.8.1`, `helmet@^8.0.0`, `cors`, `zod@^3.24.2`, `dotenv` |
| Background Workers (`apps/workers`) | Node.js, BullMQ `^5.41.2`, `ioredis@^5.5.0`, Prisma Client, Judge0 HTTP adapter + Local Sandbox (`g++`, `javac`, `python`, `node`, `sqlite3` in-memory via Python stdlib) |
| API Testing | Vitest `^5.1.2` + Supertest `^7.3.2` |

---

## 3. Monorepo Directory Map

```text
CodeArena/
├── package.json                       # pnpm workspaces + Turborepo root scripts
├── pnpm-workspace.yaml
├── turbo.json
├── .env                               # Local/cloud env vars (never commit secrets)
├── infrastructure/
│   └── docker/                        # Postgres, Redis & service containers
├── docs/
│   ├── prd.md                         # Product requirements
│   ├── architecture.md                # System architecture design
│   ├── SPEC.md                        # API & behavioral specification
│   ├── Agents.md                      # Coding conventions & invariants
│   ├── runbook.md                     # Operational runbook
│   └── PROJECT_OVERVIEW.md            # Complete system & AI context guide (this file)
├── packages/
│   ├── shared-types/src/index.ts      # Shared TypeScript enums & DTO interfaces
│   ├── validation/src/index.ts        # Shared Zod schemas & inferred types
│   ├── api-client/src/index.ts        # Typed fetch API client (`createApiClient`)
│   └── config/                        # Shared TypeScript / ESLint / Prettier configs
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma          # PostgreSQL schema (enums & 40+ models)
│   │   │   └── seed.ts                # Roles, tags, problems, study tracks & achievements seed
│   │   └── src/
│   │       ├── app.ts                 # Express app setup, health/metrics, /api/v1 routers
│   │       ├── server.ts              # HTTP server + Socket.io initialization
│   │       ├── config/                # database.ts, redis.ts, environment.ts
│   │       ├── middleware/            # authenticate, authorize, errorHandler, examGuard, rateLimit, validate
│   │       ├── queues/                # submission.queue.ts, notification.queue.ts
│   │       ├── sockets/socket.ts      # Socket.io JWT auth, rooms & Redis Pub/Sub bridge
│   │       ├── shared/                # crypto.ts, errors.ts, response.ts
│   │       └── modules/               # 16 domain modules (5-file convention each)
│   ├── workers/
│   │   └── src/
│   │       ├── index.ts               # Worker bootstrap & graceful shutdown
│   │       ├── execution.worker.ts    # BullMQ submission consumer (Run, Submit, Contests, Duels, XP)
│   │       ├── notification.worker.ts # BullMQ notification consumer (DB in-app + Resend email)
│   │       ├── judge0.adapter.ts      # Judge0 HTTP + LocalSandboxAdapter fallback
│   │       └── realtime.publisher.ts  # Redis Pub/Sub bridge publisher
│   ├── admin-web/
│   │   └── src/app/
│   │       ├── layout.tsx
│   │       ├── globals.css            # Enterprise portal sidebar, cards, tables, heatmap & code viewer CSS
│   │       └── page.tsx               # Assessments, MCQs, Code Playback, Orgs, Branding, Skill Matrix, Audit, Metrics
│   └── mobile/
│       ├── app/                       # Expo Router file-based screens (Mobile + Web)
│       └── src/
│           ├── components/editor/     # CodeEditor.web.tsx, CodeEditor.native.tsx, EditorWorkspace.tsx
│           ├── components/ui/         # Badge, Button, Card, Input, MarkdownText, Screen
│           ├── constants/editor.ts    # Language list & starter templates
│           ├── lib/                   # api.ts, socket.ts, storage.ts
│           ├── stores/                # auth.store.ts, editor.store.ts (account-scoped drafts!)
│           └── theme/tokens.ts        # Dark theme color, spacing, and radius tokens
```

---

## 4. Roles & Permissions (`RoleName`)

Users support multiple concurrent roles via the `user_roles` join table (`UserRole`):
- **`STUDENT`**: Practice problems, submit solutions, join contests/duels/classrooms, take assessments. Subject to `examGuard` lockdown (AI & Discussions disabled while an `IN_PROGRESS` assessment attempt exists).
- **`TEACHER`**: Create problems & contests, manage classrooms, post assignments & announcements, export CSV gradebooks, inspect plagiarism side-by-side diffs, leave submission code reviews, finalize contest ELO ratings.
- **`DEVELOPER`**: Practice, compete, maintain public portfolio & ELO rating.
- **`RECRUITER`**: Manage organizations, assessments, MCQs, bulk CSV candidate invites, candidate reports & code playback.
- **`INSTITUTION_ADMIN`**: Organization branding/SSO, API keys, webhooks, skill matrix, audit logs & metrics.
- **`PLATFORM_ADMIN`**: Full administrative access across problems, contests, audit logs, metrics, and operations.

---

## 5. Complete Feature Catalog

### A. Coding Practice & IDE Workspace
- **Problem Library (`apps/mobile/app/(tabs)/problems.tsx`):** Search by title/slug, filter by Difficulty (`EASY`, `MEDIUM`, `HARD`), all 12 topic tags, **★ Bookmarked**, **Unsolved Only**, **Pick Random Problem**, pagination, solved/attempted badges, and responsive LeetCode-style data table on web (`width >= 768`).
- **8 Supported Execution Languages:** C++ (`cpp`), Java (`java`), Python (`python`), JavaScript (`javascript`), TypeScript (`typescript`), Go (`go`), Rust (`rust`), and SQLite SQL (`sql`).
- **Online IDE (`EditorWorkspace.tsx`, `editor/[problemId].tsx`):**
  - Web uses `@monaco-editor/react`; native uses WebView bridge validated with Zod schemas.
  - **User-Isolated Draft Persistence (`editor.store.ts`):** Draft keys include `userId` (`draft:<userId>:<problemId>:<language>`) so switching accounts on the same machine never leaks/shares code between accounts.
  - **Desktop Ergonomics:** Collapsible/draggable split-pane divider on web, font size `A-`/`A+`, light/dark theme toggle, fullscreen mode, line/character status bar, and keyboard shortcuts (`Ctrl+Enter` Run, `Ctrl+Shift+Enter` Submit).
  - **Test Cases & Side-by-Side Output Diff:** Sample cases + Custom Input tab, plus line-by-line Expected vs Actual diff highlighting when sample output mismatches.
  - **Submission History & Performance Benchmarks:** Tap any past submission to reload code into the editor; accepted `SUBMIT` solutions show **"Beats X% Runtime · Beats Y% Memory"** with a 5-bucket latency histogram (`GET /api/v1/submissions/:id/benchmarks`).
- **SQL Practice Mode:** Problems can define `sqlSetupSql` (DDL + `INSERT` seed data), displayed in the problem description and automatically loaded into an isolated SQLite database prior to running the candidate's query.
- **Locked Editorials:** Problem editorials remain locked (`403`) until the student solves the problem (Teachers/Admins bypass this check).
- **Discussions:** Per-problem markdown threads + upvotes (locked during active exams via `examGuard`).

### B. Learning, Gamification & Analytics
- **Daily Coding Challenge (`GET /api/v1/problems/daily`):** Deterministic daily problem pinned on the Dashboard with `+50 Bonus XP` and solved-today status.
- **XP & Streak Freeze (`GET /api/v1/analytics/streak-status`, `POST /api/v1/analytics/streak-freeze`):** Accepted submissions award `+10 XP`; users hold `streakFreezes` shields to protect missed days (rendered in icy blue on the 12-week heatmap).
- **Dashboard & Topic Analytics:** Total solved, Easy/Medium/Hard breakdown, acceptance rate, current & longest streaks, 84-day activity heatmap, per-topic performance, and unlocked Achievements.
- **Curated Study Tracks (`apps/mobile/app/tracks/index.tsx`):** Ordered problem roadmaps tracking completion percentage.

### C. Competitive Programming, Duels & Portfolios
- **Timed Contests (`contests/`):** Schedules (`UPCOMING`, `LIVE`, `ENDED`), upcoming-problem hiding, duplicate-registration protection, penalty-minute scoring (`ContestSubmissionEntry`), and live Socket.io leaderboards (`contest:leaderboard`).
- **ELO Contest Rating System (`POST /api/v1/contests/:id/finalize-ratings`):** Pairwise ELO calculation (`K = 32`) updating participant deltas (`ratingBefore`, `ratingAfter`, `ratingDelta`), user `rating` / `maxRating`, and rank tiers (`Newbie` → `Pupil` → `Specialist` → `Expert` → `Candidate Master` → `Grandmaster`).
- **Public Shareable Portfolio (`apps/mobile/app/u/[id].tsx`, `GET /api/v1/users/:id/portfolio`):** Public URL (bypasses login gate) showing ELO rating badge, rating history, difficulty stats, 12-week activity heatmap, and achievements.
- **1v1 Coding Duels (`duels/`):** Create/join real-time head-to-head rooms (`duel:joined`, `duel:completed`) where first `ACCEPTED` wins automatically in `execution.worker.ts`.

### D. Teacher Studio & Classrooms
- **Classrooms (`classrooms/`):** Create classes with auto-generated `joinCode`, student enrollment, coding assignments, student CSV gradebook export, and class-wide announcement notifications.
- **Submission Code Reviews (`POST/GET /api/v1/submissions/:id/reviews`):** Teachers can leave review feedback on student submissions.
- **Plagiarism Detection & Side-by-Side Diff Viewer (`GET /api/v1/classrooms/:id/similarity`):** Tokenizes code, computes Jaccard similarity (`>= 70%`), and lets teachers inspect Student A vs Student B code side-by-side with matching lines highlighted in [classrooms/[id].tsx](file:///d:/CodingApp/apps/mobile/app/classrooms/%5Bid%5D.tsx).
- **Teacher Studio (`apps/mobile/app/teacher/index.tsx`):** UI to author & publish coding problems and launch live contests directly.

### E. AI Assistance
- **Progressive Guided Hints (`POST /api/v1/ai/hint`):** 3-tier stepped hints (`tier` `1..3`: Intuition → Pattern/DS → Complexity/Edge Cases) without spoiling full code.
- **Edge-Case & Stress Test Generator (`POST /api/v1/ai/generate-test-cases`):** Produces tricky boundary inputs loadable into Custom Input with 1 click.
- **Big-O Complexity Analyzer (`POST /api/v1/ai/analyze-complexity`):** Estimates time & space Big-O + optimization advice (via LLM or built-in loop/collection static heuristic when `AI_API_KEY` is unset).
- **Code & Error Explanations, Recommendations & Learning Plans:** Weak-topic discovery (`acceptanceRate < 60` or `solvedCount < 3`) and study plans. All AI tutor endpoints are automatically blocked during active assessments via `examGuard`.

### F. Recruitment, Live Interviews & Enterprise Suite
- **Recruitment Assessments (`assessments/`):** Server-enforced `startedAt` and `deadlineAt` timers, hashed single-use invite tokens, bulk CSV candidate invites (`POST /api/v1/assessments/:id/invite-bulk`), proctoring integrity telemetry (`TAB_SWITCH`, `WINDOW_BLUR`, `LARGE_PASTE`), and JSON/CSV candidate score reports.
- **Hybrid MCQs + Coding (`POST/GET /api/v1/assessments/:id/mcqs`, `POST .../mcqs/answer`):** `correctIndex` is stripped from candidate responses; answers score directly into the attempt.
- **Code Playback (`POST .../snapshots`, `GET .../attempts/:attemptId/playback`):** Auto-captures snapshots every 12s during timed assessment coding, viewable via a Play/Pause timeline scrubber in `admin-web`.
- **Live 1-on-1 Interview Rooms (`interviews/`):** Create/join rooms via short code with opt-in live Monaco code sync (`subscribe:interview`, `interview:code_sync`) and confidential host-only interviewer notes (`notes` hidden from candidates).
- **Enterprise Identity, API Keys, Webhooks, White-Labeling & Observability:**
  - Domain-validated Enterprise SSO (`POST /api/v1/auth/sso`).
  - Organization private problem banks (`Problem.organizationId`, filtered by `OrganizationMember`).
  - Tenant branding & SSO config (`PATCH /api/v1/organizations/:id/branding`).
  - Organization API keys (`ca_live_*`) & outbound webhooks (`whsec_*`) persisted as SHA-256 hashes only.
  - Organization Skill Matrix heatmap (`GET /api/v1/organizations/:id/skill-matrix`).
  - Compliance Audit Logs JSON/CSV (`GET /api/v1/audit-logs`) and System Metrics (`GET /api/v1/metrics` — uptime, memory, BullMQ queue counts).

---

## 6. Database Schema (`apps/api/prisma/schema.prisma`)

- **Enums:** `RoleName`, `Difficulty`, `ExecutionMode`, `SubmissionLanguage` (`CPP`, `JAVA`, `PYTHON`, `JAVASCRIPT`, `GO`, `RUST`, `TYPESCRIPT`, `SQL`), `Verdict`, `InviteStatus`, `AttemptStatus`, `DuelStatus`.
- **Core Users & Auth:** `User`, `Role`, `UserRole`, `RefreshToken`, `PasswordResetToken`, `AuditLog`.
- **Problems & Submissions:** `Problem`, `ProblemVersion`, `Tag`, `ProblemTag`, `TestCase`, `ProblemBookmark`, `Submission`, `SubmissionResult`, `SubmissionReview`.
- **Engagement & Analytics:** `Notification`, `NotificationPreference`, `UserActivity`, `UserActivityEvent`, `Achievement`, `UserAchievement`, `ProblemDiscussion`, `DiscussionUpvote`, `StudyTrack`, `StudyTrackProblem`.
- **Contests, Duels & Classrooms:** `Contest`, `ContestProblem`, `ContestParticipant`, `ContestSubmissionEntry`, `Duel`, `Classroom`, `ClassroomMember`, `ClassroomAssignment`.
- **Enterprise, Assessments & Interviews:** `Organization`, `OrganizationMember`, `OrganizationApiKey`, `OrganizationWebhook`, `Assessment`, `AssessmentProblem`, `AssessmentInvite`, `AssessmentAttempt`, `AssessmentEvent`, `AssessmentMcq`, `CodeSnapshot`, `InterviewRoom`.

---

## 7. Complete REST API Surface (`/api/v1`)

- **Ops:** `GET /health`, `GET /metrics` (Admin/InstAdmin)
- **Auth (`/auth`):** `POST /register`, `POST /login`, `POST /google`, `POST /sso`, `POST /refresh`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`
- **Users (`/users`):** `GET /me`, `PATCH /me`, `GET /:id`, `GET /:id/stats`, `GET /:id/portfolio` (public)
- **Problems (`/problems`):** `GET /`, `GET /daily`, `GET /:id`, `GET /:id/test-cases/sample`, `GET /:id/editorial`, `POST/DELETE /:id/bookmark`, `GET/POST /:id/discussions`, `POST /`, `PATCH /:id`, `DELETE /:id`
- **Discussions (`/discussions`):** `POST /:id/upvote`
- **Submissions (`/submissions`):** `POST /run` (`202`), `POST /` (`202`), `GET /`, `GET /:id`, `GET /:id/results`, `GET /:id/benchmarks`, `GET/POST /:id/reviews`
- **Analytics (`/analytics`):** `GET /dashboard`, `GET /activity`, `GET /topics`, `GET /achievements`, `GET /streak-status`, `POST /streak-freeze`
- **Contests (`/contests`):** `GET /`, `GET /:id`, `POST /:id/register`, `GET /:id/leaderboard`, `POST /`, `POST /:id/finalize-ratings`
- **Duels (`/duels`):** `GET /`, `POST /`, `POST /:id/join`
- **Tracks (`/tracks`):** `GET /`, `GET /:slug`
- **Classrooms (`/classrooms`):** `GET /`, `POST /`, `POST /join`, `GET /:id`, `POST /:id/assignments`, `GET /:id/gradebook`, `GET /:id/similarity`, `POST /:id/announce`
- **Organizations (`/organizations`):** `GET /`, `POST /`, `PATCH /:id/branding`, `POST /:id/api-keys`, `GET/POST /:id/webhooks`, `GET /:id/skill-matrix`
- **Assessments (`/assessments`):** `GET /`, `POST /`, `GET /:id`, `POST /:id/invite`, `POST /:id/invite-bulk`, `POST /:id/start`, `POST /:id/submit`, `POST /:id/events`, `GET /:id/reports`, `GET /:id/attempts`, `POST /:id/snapshots`, `GET /:id/attempts/:attemptId/playback`, `POST/GET /:id/mcqs`, `POST /:id/mcqs/answer`
- **AI (`/ai`):** `POST /explain-code`, `POST /explain-error`, `POST /hint`, `POST /generate-test-cases`, `POST /analyze-complexity`, `GET /recommendations`, `GET /learning-plan`
- **Interviews (`/interviews`):** `GET /`, `POST /`, `GET /:code`, `PATCH /:code`, `POST /:code/end`
- **Notifications (`/notifications`):** `GET /`, `PATCH /:id/read`
- **Audit (`/audit-logs`):** `GET /` (JSON or `?format=csv`)

---

## 8. Real-Time & Execution Architecture

### Socket.io (`apps/api/src/sockets/socket.ts`)
- Every connection authenticates via JWT (`handshake.auth.token` or `Authorization` header) and joins `user:${userId}`.
- **Client Subscriptions:** `subscribe:submission` (owner verified), `subscribe:contest`, `subscribe:duel`, `subscribe:interview`.
- **Emitted Events:** `submission:status`, `submission:completed`, `contest:leaderboard`, `notification:new`, `assessment:started`, `duel:joined`, `duel:completed`, `interview:code_sync`, `interview:notes_sync`.
- Workers publish socket messages via Redis channel `codearena:realtime` (`apps/workers/src/realtime.publisher.ts`), which `apps/api` subscribes to and forwards to Socket.io rooms.

### Asynchronous Execution Pipeline
1. API validates payload via Zod, writes `Submission (PENDING)`, returns HTTP `202 Accepted`, and enqueues BullMQ job (`submission` queue).
2. `execution.worker.ts` emits `RUNNING`, loads problem + ordered test cases, and executes via `FallbackExecutionAdapter`:
   - In production (or when custom Judge0 URL/API key is set), sends base64 payloads to Judge0 HTTP API (`language_id`: C++ `54`, Java `62`, Python `71`, JS `63`, Go `60`, Rust `73`, TS `74`, SQL SQLite `82`).
   - In local dev without external Judge0, runs `LocalSandboxAdapter` (spawns temp dir with `g++`, `javac`/`java`, `python`, `node`, or in-memory `sqlite3` Python script with `sqlSetupSql` prepended).
3. Saves per-test `SubmissionResult`s, updates `Submission` verdict/runtime/memory, updates `UserActivity` + `xp`, handles `ContestSubmissionEntry` & `Duel` completion, and publishes `submission:completed`.

---

## 9. Hard Security & Coding Rules (AI Model Onboarding Brief)

> **Copy or load this section into an AI model's context before modifying CodeArena:**

1. **Modular 5-File Backend Pattern:** Every API module under `apps/api/src/modules/<name>/` uses `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.schema.ts`. Keep route specifics (`/daily`, `/me`, etc.) ordered **before** parameterized `/:id` routes.
2. **Zero Code Execution in API:** Never execute untrusted user code in `apps/api`. Always queue to BullMQ `submissionQueue` -> `apps/workers`.
3. **Zero Secret / Answer Leakage:**
   - Never return `referenceSolution` or hidden `testCase` (`isHidden: true`) stdout/stderr in public APIs.
   - Never return `correctIndex` in candidate `GET /assessments/:id/mcqs`.
   - Never expose private organization problems (`organizationId != null`) to non-members.
   - Always store refresh tokens, invite tokens, org API keys, and webhook secrets hashed (`hashToken` in `shared/crypto.ts`).
   - Never leak host interview `notes` to non-hosts.
4. **Shared Packages First:** Update `packages/shared-types`, `packages/validation`, and `packages/api-client` before consuming new DTOs or endpoints in `apps/api`, `apps/workers`, `apps/mobile`, or `apps/admin-web`.
5. **Styling Reality Check:**
   - `apps/mobile` uses React Native `StyleSheet` + `src/theme/tokens.ts` (NOT Tailwind/NativeWind classes).
   - `apps/admin-web` uses CSS classes defined in `src/app/globals.css`.
6. **Verify After Edits:**
   - Regenerate Prisma client (`corepack pnpm --filter @codearena/api prisma:generate`) and push schema changes (`corepack pnpm exec prisma db push --schema=apps/api/prisma/schema.prisma`) after touching `schema.prisma`.
   - Run `corepack pnpm -r build`, `corepack pnpm -r typecheck`, and `corepack pnpm --filter @codearena/api exec vitest run --reporter=verbose`.
