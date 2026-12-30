# CodeArena — Agent Instructions

## Architecture & Stack
- Monorepo managed with `pnpm` workspaces and Turborepo.
- Modular monolith with independent background workers (do NOT introduce microservices).
- Backend (`apps/api`): Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL, Redis, BullMQ, Socket.io, Zod.
- Workers (`apps/workers`): Standalone BullMQ consumers (execution, notification, analytics).
- Mobile & Student Web (`apps/mobile`): React Native, Expo, Expo Router, React Native Web, NativeWind, Zustand, TanStack Query.
- Admin/Recruiter Portal (`apps/admin-web`): Next.js, TypeScript, Tailwind CSS.
- Shared packages: `packages/shared-types`, `packages/validation`, `packages/api-client`, `packages/config`.

## Hard Rules
- Never execute user-submitted code inside the Express API server. Always route execution through BullMQ → Execution Worker → Judge0 adapter interface.
- Never expose hidden test cases or reference solutions in public API responses.
- Always validate API inputs and WebView bridge messages with Zod.
- Store user roles via the `user_roles` join table, never a single hardcoded role column.
- Store refresh tokens as hashes in PostgreSQL; never persist raw refresh tokens.
- Use HTTP `202 Accepted` for queued submissions and follow the standard JSON response format defined in `docs/SPEC.md`.
- Platform-split the Monaco editor: `CodeEditor.native.tsx` (WebView + validated JSON bridge) and `CodeEditor.web.tsx` (`@monaco-editor/react`).

## Backend Module Convention
Every module under `apps/api/src/modules/<name>/` must split into:
`*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.schema.ts`.

## Workflow
- Work strictly on the current milestone requested. Do not scaffold future modules (AI, contests, recruitment) unless asked.
- Verify TypeScript compilation (`tsc --noEmit`) or relevant tests after making changes.
- Commit-ready code only: no placeholder secrets or committed `.env` files.