# CodeArena — Technical Specification (`SPEC.md`)

**Version:** 1.0  
**Base API Prefix:** `/api/v1`  
**Status:** Finalized for Milestone 1+ Implementation

---

## 1. API Conventions & Standard Envelopes

### 1.1 Headers & Content Type
- Request / Response Content-Type: `application/json`
- Authentication: `Authorization: Bearer <jwt_access_token>`

### 1.2 Standard Response Formats

#### Success (`200 OK`, `201 Created`, `202 Accepted`)
```json
{
  "success": true,
  "message": "Submission created",
  "data": {
    "submissionId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "PENDING"
  }
}
```

#### Paginated List (`200 OK`)
```json
{
  "success": true,
  "message": "Problems fetched",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 120,
      "totalPages": 6
    }
  }
}
```

#### Error (`400`, `401`, `403`, `404`, `409`, `429`, `500`)
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": []
  }
}
```

| HTTP Status | Error Code | Usage |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Zod schema validation failure or malformed payload |
| `401` | `UNAUTHORIZED` | Missing, expired, or invalid access/refresh token |
| `403` | `FORBIDDEN` | Insufficient role (`user_roles`) or cross-organization access |
| `404` | `NOT_FOUND` | Resource does not exist (or hidden from caller) |
| `409` | `CONFLICT` | Duplicate email, duplicate contest registration, duplicate active invite |
| `429` | `RATE_LIMITED` | Rate limit exceeded on auth, run, or submit endpoints |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |

---

## 2. Shared Enums

```typescript
export enum RoleName {
  STUDENT = 'STUDENT',
  DEVELOPER = 'DEVELOPER',
  RECRUITER = 'RECRUITER',
  INSTITUTION_ADMIN = 'INSTITUTION_ADMIN',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum Language {
  CPP = 'cpp',
  JAVA = 'java',
  PYTHON = 'python',
  JAVASCRIPT = 'javascript',
}

export enum ExecutionMode {
  RUN = 'RUN',
  SUBMIT = 'SUBMIT',
}

export enum Verdict {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  WRONG_ANSWER = 'WRONG_ANSWER',
  TIME_LIMIT_EXCEEDED = 'TIME_LIMIT_EXCEEDED',
  MEMORY_LIMIT_EXCEEDED = 'MEMORY_LIMIT_EXCEEDED',
  COMPILATION_ERROR = 'COMPILATION_ERROR',
  RUNTIME_ERROR = 'RUNTIME_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}
```

---

## 3. REST API Endpoints (`/api/v1`)

### 3.1 Auth (`/auth`)
| Method | Path | Auth | Request Body | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | `{ email, password, name, role? }` | `201` `{ user, accessToken, refreshToken }` |
| `POST` | `/auth/login` | Public | `{ email, password }` | `200` `{ user, accessToken, refreshToken }` |
| `POST` | `/auth/refresh` | Public | `{ refreshToken }` | `200` `{ accessToken, refreshToken }` |
| `POST` | `/auth/logout` | Bearer | `{ refreshToken?, allSessions? }` | `200` `{ revoked: true }` |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | `200` `{ sent: true }` |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | `200` `{ reset: true }` |

> **Security Rule:** `refresh_tokens` stores only a cryptographic hash (e.g., SHA-256) of the refresh token. Rotating refresh tokens revokes the previous token in a DB transaction.

### 3.2 Users (`/users`)
| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/me` | Bearer | Returns current user + `roles[]` |
| `PATCH` | `/users/me` | Bearer | Update profile fields (`name`, `bio`, `avatarUrl`) |
| `GET` | `/users/:id` | Bearer | Public developer/student profile |
| `GET` | `/users/:id/stats` | Bearer | Solved counts, acceptance rate, streak |

### 3.3 Problems (`/problems`)
| Method | Path | Auth | Query / Body | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/problems` | Optional/Bearer | `?page&limit&search&difficulty&topic` | Paginated problem list |
| `GET` | `/problems/:id` | Optional/Bearer | — | Statement, constraints, tags, sample cases only |
| `GET` | `/problems/:id/test-cases/sample` | Optional/Bearer | — | Public sample test cases only (`isHidden = false`) |
| `POST` | `/problems/:id/bookmark` | Bearer | — | Idempotent bookmark |
| `DELETE` | `/problems/:id/bookmark` | Bearer | — | Remove bookmark |

> **Security Rule:** Hidden test cases (`isHidden = true`) and reference solutions must never be returned by any public or candidate endpoint.

### 3.4 Submissions (`/submissions`)
| Method | Path | Auth | Body / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/submissions/run` | Bearer | `{ problemId, language, sourceCode, stdin? }` | `202` `{ submissionId, status: "PENDING" }` |
| `POST` | `/submissions` | Bearer | `{ problemId, language, sourceCode, contestId?, assessmentAttemptId? }` | `202` `{ submissionId, status: "PENDING" }` |
| `GET` | `/submissions` | Bearer | `?problemId&page&limit` | User's own submissions |
| `GET` | `/submissions/:id` | Bearer | — | Submission metadata, source code, verdict, metrics |
| `GET` | `/submissions/:id/results` | Bearer | — | Permitted test-case results (hidden inputs/outputs masked) |

### 3.5 Contests (`/contests`)
| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/contests` | Optional/Bearer | Paginated upcoming/live/past contests |
| `GET` | `/contests/:id` | Optional/Bearer | Contest metadata & problems (problems visible once started) |
| `POST` | `/contests/:id/register` | Bearer | Enforces unique `(contestId, userId)` |
| `GET` | `/contests/:id/leaderboard` | Optional/Bearer | Ranked by accepted count + penalty time |

### 3.6 Assessments (`/assessments`)
| Method | Path | Auth (Roles) | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/assessments` | `RECRUITER`, `INSTITUTION_ADMIN` | Org-scoped assessment creation |
| `GET` | `/assessments` | `RECRUITER`, `INSTITUTION_ADMIN` | Org-scoped list |
| `GET` | `/assessments/:id` | Org member or invited candidate | Role-filtered payload |
| `POST` | `/assessments/:id/invite` | `RECRUITER`, `INSTITUTION_ADMIN` | Generates unique invite token; prevents duplicate active invites |
| `POST` | `/assessments/:id/start` | Invited Candidate | Sets server-controlled `started_at` and `deadline_at` |
| `POST` | `/assessments/:id/submit` | Invited Candidate | Finalizes attempt before `deadline_at` |
| `GET` | `/assessments/:id/reports` | `RECRUITER`, `INSTITUTION_ADMIN` | Candidate scores & CSV export (`?format=csv`) |

### 3.7 Analytics (`/analytics`)
| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/dashboard` | Bearer | Total solved, difficulty breakdown, acceptance rate, streak |
| `GET` | `/analytics/activity` | Bearer | Daily/recent activity heatmap & events |
| `GET` | `/analytics/topics` | Bearer | Topic-wise solved & accuracy breakdown |

---

## 4. Database Schema Specification (PostgreSQL + Prisma)

All tables use `UUID` primary keys (`@id @default(uuid())`) and `created_at` / `updated_at` timestamps.

### 4.1 Core Tables
- `users`: `id`, `email` (unique), `password_hash`, `name`, `avatar_url`, `email_verified_at`
- `roles`: `id`, `name` (unique `RoleName`)
- `user_roles`: `id`, `user_id`, `role_id` — unique `(user_id, role_id)`
- `organizations`: `id`, `name`, `slug` (unique)
- `organization_members`: `id`, `organization_id`, `user_id`, `role` — unique `(organization_id, user_id)`
- `problems`: `id`, `slug` (unique), `title`, `description`, `difficulty`, `time_limit_ms`, `memory_limit_kb`, `is_published`, `current_version_id`
- `tags`: `id`, `name` (unique), `slug` (unique)
- `problem_tags`: `problem_id`, `tag_id` — composite PK / unique `(problem_id, tag_id)`
- `test_cases`: `id`, `problem_id`, `input`, `expected_output`, `is_hidden`, `order_index`
- `submissions`: `id`, `user_id`, `problem_id`, `problem_version_id`, `mode` (`RUN`/`SUBMIT`), `language`, `source_code`, `stdin`, `verdict`, `execution_time_ms`, `memory_kb`
- `submission_results`: `id`, `submission_id`, `test_case_id`, `verdict`, `execution_time_ms`, `memory_kb`, `stdout`, `stderr`
- `contests`: `id`, `title`, `slug` (unique), `starts_at`, `ends_at`, `status`
- `contest_problems`: `id`, `contest_id`, `problem_id`, `order_index`, `points`
- `contest_participants`: `id`, `contest_id`, `user_id`, `score`, `penalty_minutes` — unique `(contest_id, user_id)`
- `assessments`: `id`, `organization_id`, `title`, `duration_minutes`, `max_candidates`, `starts_at`, `ends_at`
- `assessment_problems`: `id`, `assessment_id`, `problem_id`, `order_index`, `points`
- `assessment_invites`: `id`, `assessment_id`, `email`, `token_hash` (unique), `status`, `expires_at` — partial/active unique `(assessment_id, email)`
- `assessment_attempts`: `id`, `assessment_id`, `user_id`, `invite_id`, `started_at`, `deadline_at`, `submitted_at`, `status`
- `notifications`: `id`, `user_id`, `type`, `title`, `body`, `read_at`
- `user_activity`: `id`, `user_id`, `activity_date`, `submissions_count`, `accepted_count` — unique `(user_id, activity_date)`

### 4.2 Supporting Tables
`refresh_tokens`, `problem_versions`, `contest_submission_entries`, `assessment_attempt_problems`, `assessment_answers`, `assessment_events`, `user_activity_events`, `audit_logs`, `achievements`, `user_achievements`, `notification_preferences`.

---

## 5. Mobile WebView JSON Bridge (`CodeEditor.native.tsx`)

All messages crossing the React Native ↔ Monaco `WebView` boundary must be JSON-serialized and validated with Zod schemas from `packages/validation`.

### 5.1 Native → WebView Messages
```json
{ "type": "INIT_EDITOR", "payload": { "language": "cpp", "sourceCode": "", "theme": "dark", "fontSize": 14 } }
{ "type": "SET_LANGUAGE", "payload": { "language": "python" } }
{ "type": "SET_CODE", "payload": { "sourceCode": "print('hello')" } }
{ "type": "SET_THEME", "payload": { "theme": "light" } }
{ "type": "SET_FONT_SIZE", "payload": { "fontSize": 16 } }
```

### 5.2 WebView → Native Messages
```json
{ "type": "EDITOR_READY", "payload": {} }
{ "type": "CODE_CHANGED", "payload": { "sourceCode": "..." } }
{
  "type": "RUN_CODE",
  "payload": {
    "language": "cpp",
    "sourceCode": "#include <iostream>",
    "stdin": "5"
  }
}
{
  "type": "SUBMIT_CODE",
  "payload": {
    "language": "cpp",
    "sourceCode": "#include <iostream>"
  }
}
```

---

## 6. BullMQ Queues & Job Payloads

### 6.1 `submission` Queue
```typescript
interface SubmissionJobPayload {
  submissionId: string;
  userId: string;
  problemId: string;
  mode: 'RUN' | 'SUBMIT';
  language: 'cpp' | 'java' | 'python' | 'javascript';
  sourceCode: string;
  stdin?: string;
}
```
- **Retry Policy:** Max 3 attempts with exponential backoff for transient infrastructure errors (Judge0 HTTP 5xx / timeout / Redis blip).
- **Non-Retryable:** `WRONG_ANSWER`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`, `MEMORY_LIMIT_EXCEEDED`.

### 6.2 `notification` Queue
```typescript
interface NotificationJobPayload {
  userId: string;
  channel: 'IN_APP' | 'EMAIL' | 'PUSH';
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}
```

---

## 7. Socket.io Real-Time Contract

- **Handshake Auth:** Client passes JWT in `socket.handshake.auth.token`.
- **Room Subscriptions:** Server validates user identity/ownership before joining `user:<userId>`, `submission:<submissionId>`, `contest:<contestId>`, or `assessment:<assessmentId>`.

| Event Name | Payload |
| :--- | :--- |
| `submission:status` | `{ submissionId: string, status: "PENDING" \| "RUNNING" }` |
| `submission:completed` | `{ submissionId: string, verdict: Verdict, executionTimeMs: number, memoryKb: number }` |
| `contest:leaderboard` | `{ contestId: string, updatedAt: string }` |
| `notification:new` | `{ id: string, type: string, title: string, body: string, createdAt: string }` |
| `assessment:started` | `{ assessmentId: string, attemptId: string, startedAt: string, deadlineAt: string }` |
