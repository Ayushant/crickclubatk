# Atkind Play V1 (development branch)

This `atkind-play-v1` branch adds an independent six-tool Atkind Play product on top of the earlier Cricket Club preview source. The branch entry point is `/tools`, with Home `/play`, Explore `/explore`, Progress `/progress`, Profile `/profile`, and passes `/passes`. New data and APIs use `v1_` tables and `/api/v1` routes; the old cohort system is separate and is not a V1 pass.

**Release state:** the V1 implementation has a protected preview in the kayushant-owned Vercel project `atkind-play-v1-staging`. Checkout and text AI are disabled; all 59 staging UAT checks and G1–G9 launch approvals are pending. This preview has no configured nonproduction backend and is not a production release. Read [progress](docs/PROGRESS.md), [requirements matrix](docs/REQUIREMENTS_MATRIX.md), [architecture](docs/ARCHITECTURE.md), [test report](docs/TEST_REPORT.md), and [release checklist](docs/RELEASE_CHECKLIST.md) before enabling sales.

`npm ci && npm test && npm run lint && npm run typecheck && npm run build` checks the local source. Apply `supabase/migrations` in timestamp order to a separate **nonproduction** Supabase project for authenticated staging flows. `ATKIND_V1_PAYMENTS_ENABLED` and `ATKIND_V1_AI_ENABLED` default to false. The new V1 payment endpoint is `/api/v1/passes/webhook`; the new AI worker is `/api/v1/cricbuddy/jobs`. The earlier routes below document the retained Cricket Club foundation, not V1 release readiness.

## Earlier Cricket Club foundation

An adult-only cricket club application built with Next.js App Router, Supabase Auth/Postgres, Razorpay Orders, and a guarded CricBuddy worker contract. This repository is a **working foundation and public preview**, not an approved paid launch. No cohort is seeded as published and payments are disabled by default.

## Run locally

Requirements: Node.js 24, npm, and a separate nonproduction Supabase project for connected flows.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Without credentials, public pages and the sample activity work; account, payment, and AI actions show unavailable states. Do not use the existing shared `cricket` Supabase production project as a disposable test database.

Run checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` uses PGlite to apply both migrations to a fresh PostgreSQL instance and check seat, upgrade, credit, and duplicate-fulfilment logic. It does not substitute for a Supabase branch, Razorpay sandbox, or browser tests with authenticated accounts.

## Configuration

Copy `.env.example` and supply each variable from the relevant operator. Keep `SUPABASE_SECRET_KEY`, Razorpay secrets, `JOB_SECRET`, and CricBuddy service credentials server-only. `NEXT_PUBLIC_RAZORPAY_KEY_ID` must match `RAZORPAY_KEY_ID`. `PAYMENTS_ENABLED` defaults to `false`; no live charges are needed for local verification.

1. Create a **nonproduction** Supabase project or isolated branch. Back it up, then apply `supabase/migrations` in timestamp order. Do not reset the connected production database. Verify RLS and role grants in Supabase advisors.
2. Configure Supabase email OTP/magic-link URLs for `/auth/callback`, a production email sender, and session refresh. Public signup must never create a staff role.
3. After a trusted staff user signs in, bootstrap the first administrator by inserting their verified `auth.users.id` into `public.staff_roles` with role `admin` using a privileged SQL session. Record the actor and reason in `audit_events`. Do not infer an admin from email domain or signup order.
4. Enter approved policy versions, tax treatment, actual host names and times, plan versions, and clinic groups. The 42 activities are **draft**. Use `/admin/content` to edit, review, and publish each one after a real qualified reviewer checks it.
5. Configure Razorpay **test mode** keys and webhook secret. The endpoint is `/api/webhooks/razorpay`. Test `payment.captured` and `order.paid` with real sandbox events before setting `PAYMENTS_ENABLED=true`. Configure the worker and reconciliation schedule. Production keys must remain separate.
6. Configure a CricBuddy adult service that implements `docs/CRICBUDDY-CONTRACT.md`, then set `CRICBUDDY_CONTRACT_VERSION=adult-v1`. The existing deployed CricBuddy `/api/coach` endpoint does **not** meet this contract yet.
7. Set `NEXT_PUBLIC_SITE_URL` to the exact origin used for authentication and CSRF checks. Run a full release review before publishing a cohort.

## Architecture

- `src/app` contains public, account, member, coach, operations, and API routes.
- `supabase/migrations` contains the relational schema, RLS, seat and credit functions, and 42 draft activities.
- `src/lib/razorpay.ts` verifies Checkout HMAC and webhook raw-body signatures. `src/lib/payments.ts` reconciles provider status before calling the idempotent database fulfilment function.
- `src/lib/cricbuddy-adapter.ts` is the server-only adult service contract. Jobs and member credits are stored in Postgres; unknown provider outcomes retain their reservation.
- `public/fonts` contains locally hosted Manrope and Newsreader with their OFL licenses.
- `evidence` contains browser screenshots and an automated viewport report.

## Operational runbooks

### Publish content and cohorts

Use `/admin/content` for each activity. Draft → reviewed requires a real reviewer; reviewed → published is explicit and audited. Configure a cohort in the database with UTC start/end and sales windows, three plan versions, two club events, two clinics per group, actual verified hosts, policy versions, tax treatment, AI budgets, and service credentials. `/admin/cohorts` checks these before publication. A published cohort with a later service outage needs an operator hold on sales (`PAYMENTS_ENABLED=false`) and member communication.

### Reconcile payment and capacity

Inspect the original `orders` row and Razorpay order/payment IDs. `/api/checkout/status` checks the provider order and captured payment; webhook and callback use the same `fulfil_captured_order` function. Never mark a membership paid from a browser callback alone. `refund_due` means payment was captured but safe admission failed. Do not move the buyer to another cohort without consent. Resolve the refund through the provider and record its status before telling the customer funds were returned.

### Refunds

`/account/billing` creates a `requested` row; `/admin/refunds` displays the queue. **Provider refund submission, approval, and entitlement reversal are not implemented.** Finance must not treat `requested` or `pending` as processed. Sales must remain disabled until a stable provider idempotency key, amount validation, reversal rules, and refund reconciliation are verified in test mode.

### AI budgets and failures

`ai_settings.enabled` is the operator kill switch. Keep it false until the adult provider contract, pricing version, cost accounting, and worker schedule pass tests. Requests reserve a grant and maximum cost inside one database transaction. A provider outcome that cannot be verified is marked `unknown`; the credit stays reserved for staff reconciliation. Never start unlimited fresh provider attempts. Review `ai_attempts`, `ai_requests`, and dead jobs without logging question text in operational logs.

### Moderation

Member reports appear at `/admin/moderation`. A moderator can hide or dismiss with an audit reason. Staff roles are read fresh from `staff_roles`. Suspensions, appeals, and abuse escalation require further implementation before a public community launch.

### Backup and restore

Take a Supabase backup before any migration. Restore into a separate nonproduction project, apply migrations in order, verify user count, membership/order counts, RLS, storage policies, and webhook replay against the restored copy. The migration has no destructive reset. A production rollback must be a reviewed forward migration or restore plan; do not drop financial ledgers to reverse a release.

See [workflow matrix](docs/WORKFLOW-MATRIX.md), [test evidence](docs/TEST-EVIDENCE.md), and [release readiness](docs/RELEASE-READINESS.md).
