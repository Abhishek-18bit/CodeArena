# CodeArena

**Practice. Compete. Improve. Get Hired.**

Cross-platform coding practice, competitive programming contests, progress analytics, and organization-run recruitment assessments.

## Workspace Structure

- `apps/api` — Express modular monolith (`/api/v1`) + Socket.io + Prisma ORM
- `apps/workers` — Standalone BullMQ workers (execution via Judge0, notifications)
- `apps/mobile` — React Native + Expo + Expo Router (+ React Native Web)
- `apps/admin-web` — Next.js Recruiter & Platform Admin Portal
- `packages/shared-types` — Shared TypeScript types and enums
- `packages/validation` — Shared Zod validation schemas
- `packages/api-client` — Typed REST client
- `packages/config` — Shared TypeScript configs
- `infrastructure/docker` — Production Dockerfiles & Compose
- `docs/` — [PRD](docs/prd.md), [Architecture](docs/architecture.md), [SPEC](docs/SPEC.md), [Runbook](docs/runbook.md)

## Local Development Setup

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Install workspace dependencies
corepack pnpm install

# 3. Start PostgreSQL & Redis
docker compose up -d

# 4. Run Prisma migrations & seed roles, topics, and sample problems
corepack pnpm --filter @codearena/api exec prisma migrate dev --name init
corepack pnpm --filter @codearena/api prisma:seed

# 5. Typecheck, build, and run tests
corepack pnpm -r typecheck
corepack pnpm -r build
corepack pnpm --filter @codearena/api test
```

## Running Apps Individually

```bash
# API & Workers
corepack pnpm --filter @codearena/api dev
corepack pnpm --filter @codearena/workers dev

# Student Web / Mobile & Admin Portal
corepack pnpm --filter @codearena/mobile web
corepack pnpm --filter @codearena/admin-web dev
```
