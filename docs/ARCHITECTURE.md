# Atkind Play V1 architecture

**Status:** target architecture, 4 December 2026. This is not a claim that the target system is implemented or approved for launch. The product requirements, UX specification, technical specification, revenue model and UAT workbook supplied on this date define the V1 target. The latest user directive explicitly requires an independent Atkind Play project and supersedes the technical specification's suggestion to extend CricBuddy.

## Current baseline and boundary

This repository is independent of `Ayushant/cricket`. It currently contains an adult Cricket Club public preview and an unfinished fixed-cohort Club/Player/Circle backend. Its [README](../README.md), [migration](../supabase/migrations/20261203211245_launch_core.sql) and [release hold](RELEASE-READINESS.md) describe what exists. The latest V1 specification instead requires one Atkind Play account with Free, Plus and Pro access to six native tools. The existing cohort schema and UI cannot be reinterpreted as that offer. Keep payments disabled and do not publish the old tiers while implementing the new model.

The Git repository is `Ayushant/crickclubatk`. The current public Vercel project `crickclubatk` belongs to the `kayushant@gmail.com` account and was deployed from source files at commit `14bb416`; it is not Git-connected. It has no verified independent Supabase, merchant, email or CricBuddy production integration. The existing `cricket` Supabase project and CricBuddy application remain separate and must not be migrated or modified for this work.

## System context

```mermaid
flowchart LR
    Browser[Atkind Play browser] --> Web[Next.js App Router]
    Web --> Auth[Independent Supabase Auth]
    Web --> DB[Independent Postgres with RLS]
    Web --> Storage[Private object storage]
    Web --> Razorpay[Razorpay Orders and refunds]
    Web --> Queue[Durable Postgres jobs]
    Queue --> CricBuddy[CricBuddy adult service adapter]
    Queue --> Email[Transactional email adapter]
    Queue --> DB
```

The browser supplies intent and displays results. It never decides price, tier, owner, role, remaining credit or whether a payment captured. Server routes enforce authentication and authorisation independently. Database constraints and transactions enforce financial and credit invariants. Provider credentials stay server-side. The CricBuddy boundary uses opaque Atkind request/account identifiers, not shared tables or passwords.

## Application domains

| Domain | V1 responsibility | Current state |
|---|---|---|
| Identity | Adult eligibility, verified account, goal and language preferences, versioned consent, recovery and logout | Partial account/auth flows; no complete V1 goal/language flow |
| Membership | Free, Plus and Pro rolling 30-day passes, immutable plan snapshots, expiry, early renewal and upgrade | Fixed dated Club/Player/Circle cohorts only |
| Payments | Server orders, capture verification, webhook deduplication, reconciliation, provider refunds and receipt history | Cohort purchase/fulfilment foundation; refund provider processing absent |
| Tools | Native CricBuddy, FitCoach, Fuel, Focus, Cricket IQ and Matchroom | CricBuddy adapter/credit foundation and Cricket Club activities only |
| Shared plan/progress | User-controlled daily plan, deduplicated completion events, private history | Cricket Club plan/record foundation only |
| Content | Versioned original catalogue, qualified review, rights, translations, schedule/archive | 42 draft cricket activities; not approved V1 catalogue |
| Explore | Cricket editorial feed, permitted embeds, interactions, moderation and blocks | Partial paid cohort community, not V1 Explore |
| Operations | Scoped editorial, finance, moderation, support and technical controls with audit | Partial admin screens and roles |

Keep route handlers and domain modules in one Next.js application. As domains grow, move business rules from route files into server-only domain services; do not add microservices for the deterministic tools. Use a single durable Postgres job/outbox mechanism for provider work, notifications, reconciliation and deletion. Jobs need leases, bounded attempts, idempotency keys, visible dead-letter state and operator recovery.

## Additive data transition

1. Create an **independent nonproduction Supabase project** and back it up before applying migrations. Run the existing migrations there for compatibility tests only. Do not apply this repository's schema to the CricBuddy database.
2. Add V1 pass tables and policies in new migrations. The old `cohorts`, `plan_versions`, `memberships`, `orders` and `credit_grants` are cohort-bound, including a required `cohort_id` and a unique `(user_id, cohort_id)` membership key. They cannot represent consecutive rolling periods. Preserve them until historical data and references have been inventoried; do not rename or drop them as a shortcut.
3. Model immutable published **plan versions** and **price/entitlement snapshots**. A pass period has `starts_at`, `ends_at`, tier, status and captured order provenance. Use half-open UTC access: `starts_at <= now() < ends_at`. The server formats dates for Asia/Kolkata. Use integer paise and explicit tax treatment. A Free account is an authenticated state, not a zero-value paid order.
4. A new base purchase starts a 30-day period according to the approved start rule. An early renewal creates the next non-overlapping period beginning at the current period's end. An upgrade changes the **current** period to Pro for its remaining time after verified ₹200 capture, adds exactly 20 credits and preserves spent credits and expiry. Repeated or stale fulfilment must not grant a second delta. Refund/revocation rules must account for dependent upgrades and future renewals without rewriting financial history.
5. Add user goal/preferences, tool catalogue versions, deterministic plan versions, assignments, tasks, habit logs, workout sessions, meal plans, lesson attempts, challenge attempts and a shared completion event key. Keep prior plan/catalogue versions readable so later edits do not change historical results.
6. Add content rights/reviewer/language state, social reactions/replies/votes/reports/blocks, notification preferences, privacy request processing and audit records with explicit ownership and RLS. Private uploads need a separate reviewed storage design; V1 must not accept child media.
7. Generate database types from the migrated independent Supabase schema. Test policies with distinct anonymous, Free, paid, expired and staff identities. A PGlite migration test is useful but does not verify Supabase Auth, PostgREST grants or storage policies.

Do not expose direct writes to financial, role or entitlement tables. Transactional functions must check trusted server context and enforce unique payment, fulfilment, reservation and completion keys. Financial/credit ledgers remain append-only; reversals are new entries.

## Entitlement and payment invariants

- Published V1 price: Plus ₹199 and Pro ₹399 **total customer-facing** per 30-day pass, subject to founder sign-off and confirmed tax treatment. Free costs ₹0 and receives no paid AI credits. Plus receives 10 text credits; Pro receives 30. Upgrade Plus→Pro costs ₹200 and adds 20 credits to the current period. No automatic renewal.
- Create an order only from a trusted published plan version. The browser cannot set amount, currency, owner, period dates, credit delta or role. Carry an idempotency key, purchase purpose and expected membership version. Prevent conflicting pending orders.
- Verify Checkout signature and independently verify provider order, captured payment, amount, INR currency and ownership before fulfilment. Store raw webhook event identity and deduplicate both transport events and business fulfilment.
- A captured but ineligible or stale payment takes an auditable refund-due path; a delayed event after a processed refund cannot restore access. Authorised-but-uncaptured stays pending. Browser closure must recover the original order without a new charge.
- Refund status is distinct from order state: requested → approved → submitted/pending → processed or failed. Only provider-confirmed processed refunds appear completed. A full base refund revokes affected access and unused credits; upgrade and renewal dependencies require explicit rules and tests before sales.
- Expiry is checked on every protected request even if scheduling fails. Own paid outputs and receipts remain readable after normal expiry, while new paid writes fail.

## Tool execution contracts

The five tools other than CricBuddy use **published, versioned, reviewed** catalogue records and deterministic rules. A validated request plus catalogue version produces a stable plan/result ID. User edits create a new version. If no safe reviewed match exists, return an explained empty result and alternatives; never fabricate a recommendation. Completion uses a unique `(owner, activity or attempt, action instance)` key to prevent double counting across Today, the tool and Progress.

- **FitCoach:** reviewed adult exercise/routine selection by time, equipment and experience; durable timer state and completion; compatible swaps and rest options. No diagnosis or rehabilitation prescription.
- **Fuel:** reviewed Indian meal combinations, budget/preferences/exclusions, swaps, hydration and shopping list. No allergen guarantee, child diet or unsafe calorie target.
- **Focus:** owned tasks, rescheduling/overlap decision, habits and timers whose elapsed state survives reload. Reports use actual events.
- **Cricket IQ:** versioned original lessons/questions, answers, explanations, retry rules and retained attempt history.
- **Matchroom:** published fictional daily scenario at the Asia/Kolkata day boundary, original quizzes and constrained squad game. No real-money mechanic or purchased rank.

CricBuddy alone crosses the external AI boundary. The existing [adapter contract](CRICBUDDY-CONTRACT.md) is a starting point, not a verified connection. The actual adult service must authenticate server-to-server, deduplicate by durable request ID, enforce bounded text input/output, return attributable model units/cost/pricing version and handle unknown outcomes. Before a call, atomically verify adult paid entitlement, one available credit, concurrency/rate and global/account spend budgets; reserve credit and maximum spend; enqueue work. Do not hold a transaction open during network inference. Success settles once, terminal failure releases once while retaining actual cost, and unknown acceptance remains reserved for reconciliation. The operator can pause AI and affected sales. No live provider means an honest unavailable state.

## Content, security and operations

The UAT workbook's content inventory is a **minimum proposed production catalogue**, not supplied reviewed content. The existing 42 Cricket Club drafts must not be labelled reviewed or used to satisfy the new inventory by count alone. Editorial workflow is draft → review → approved → scheduled/published → archived, recording qualified reviewer, source/rights, language and version. Explore embeds must use approved hosts/paths and platform-permitted flows with lazy load and open-original fallback; never proxy arbitrary user URLs.

Use RLS or equivalent deny-by-default ownership checks for every exposed table, independent server checks for every route/worker, fresh staff role reads, isolated finance/editorial/moderation scopes, secure cookies, safe redirects, CSRF/origin checks, rate limits, sanitisation and a compatible CSP. Keep prompts, credentials, payment data and private media URLs out of logs. Export/deletion must track actual status, retention exceptions and backup handling; do not mark a profile-row deletion as complete erasure. Monitor provider spend, payment reconciliation, queue health, failed notifications, reports and security events. Define backup/restore, incident and rollback runbooks.

## Environment and release separation

| Environment | Purpose | Required isolation |
|---|---|---|
| Development | Local authoring and disposable fixtures | No live merchant/provider keys or real customer data |
| Staging | Auth, Razorpay test mode, content and P0 UAT | Independent Supabase data, separate secrets and callback URLs |
| Production | Founder-approved controlled pilot | Separate credentials, reviewed content/policies, alerts, backups and launch cap |

The current Vercel production deployment is a **public code preview**, not V1 production authorisation. Its source was uploaded directly because `kayushant@gmail.com` has no GitHub login connection; future GitHub pushes will not deploy automatically. Connect the founder-owned GitHub account deliberately, verify project/team/branch and set deployment checks before using Git-based continuous deployment. Keep the current old-offer payment flag disabled during the transition.

The five-day schedule in the technical specification is an agency target, not evidence of completion. Release requires all 59 P0 UAT rows to pass in staging, no unresolved critical/high payment/privacy/safety/entitlement/data-loss defects, actual provider and merchant tests, approved catalogue and legal terms, measured AI cost, 50 concurrent readers and 10 concurrent AI requests without overspend, backup restore evidence and founder approval. Record exact evidence in [TEST_REPORT](TEST_REPORT.md) and unresolved dependencies in [BLOCKERS](BLOCKERS.md) as those files are created.
