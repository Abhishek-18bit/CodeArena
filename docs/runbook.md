# CodeArena — Operations & Deployment Runbook

## 1. Pre-Deployment Checklist
- Ensure all secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATABASE_URL`, `REDIS_URL`, `JUDGE0_API_KEY`) are set in the target environment (never commit `.env`).
- Run database migrations before starting new API/worker containers:
  ```bash
  pnpm --filter @codearena/api exec prisma migrate deploy
  pnpm --filter @codearena/api prisma:seed
  ```

## 2. Services & Health Checks
- **API Health:** `GET /api/v1/health` checks PostgreSQL (`SELECT 1`) and Redis (`PING`), returning `200` (`status: "ok"`) or `503` (`status: "degraded"`).
- **Workers:** Run `apps/workers` independently from `apps/api`. Scale worker replicas based on BullMQ `submission` queue depth.

## 3. Judge0 Sandbox Operations
- Host Judge0 on an isolated Linux VPS (or managed provider) with no network route to CodeArena's PostgreSQL or Redis instances.
- Configure `JUDGE0_BASE_URL` and `JUDGE0_API_KEY` in the worker environment.
- Transient Judge0 5xx/timeouts retry up to 3 times with exponential backoff; exhausted jobs mark the submission `INTERNAL_ERROR` and notify the user via `submission:completed`.

## 4. Web & Mobile Releases
- **Admin & Recruiter Portal (`apps/admin-web`):** Deploy to Vercel with `NEXT_PUBLIC_API_URL` pointing to the production API.
- **Mobile (`apps/mobile`):** Build Android/iOS binaries via Expo EAS (`eas build --platform all --profile production`) using `apps/mobile/eas.json`.
