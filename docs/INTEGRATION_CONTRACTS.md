# Atkind Play V1 integration contracts

## CricBuddy

The existing CricBuddy application and database remain independent. [The adult adapter contract](CRICBUDDY-CONTRACT.md) is a draft boundary; the actual provider has not confirmed it. Atkind sends a bounded text request with opaque request/account identifiers and an idempotency key through a server-only credential. The response must include a validated answer, provider/model, billable units, pricing version, attributable cost and outcome identity. Unknown outcomes require reconciliation before retry. Until verified, no production AI call or paid promise is enabled.

## Razorpay

Server creates INR paise orders from immutable V1 plan snapshots. Checkout callback is advisory. The server verifies signature, independently confirms captured provider payment, amount, currency and owner, and fulfils once. Raw-body webhooks deduplicate provider events. Refund processing needs a stable idempotency key, provider status reconciliation and exact entitlement reversal. Existing cohort code is not a verified V1 implementation.

## Supabase

Use a new, independent project for Atkind Play. The public key is browser-safe; secret/service key stays server-side. RLS denies cross-user reads, and server operations recheck adult status, pass interval and role. Apply additive migrations in isolated staging and generate types from the migrated schema. Do not share auth or tables with CricBuddy.

## Email and Explore media

Use an approved transactional sender with durable outbox state for verification/receipts/reminders. No email is claimed sent before provider confirmation. Explore uses original or rights-approved media and permitted, host-validated embeds with open-original fallback. No scraping or arbitrary URL fetch.

An endpoint-level OpenAPI contract must be added as each V1 route is implemented. The existing Cricket Club routes are not the V1 contract.
