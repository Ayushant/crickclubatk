# Atkind Play V1 billing contract

This contract applies only to the independent V1 pass tables in `20261204140000_atkind_passes.sql`. The previous Cricket Club cohorts, orders and credit grants are unrelated. V1 sales are closed by default: `ATKIND_V1_PAYMENTS_ENABLED=false`, the two seeded plan versions are unpublished, and an independent staging Supabase/Razorpay setup has not been verified.

## Prices and periods

| Choice | Server amount | Allowance | Term |
|---|---:|---:|---|
| Free | ₹0 | 0 text credits | Authenticated account, no paid period |
| Plus | ₹199 total | 10 text credits | 30×24 hours after verified capture |
| Pro | ₹399 total | 30 text credits | 30×24 hours after verified capture |
| Plus → Pro | ₹200 total | +20 text credits | Current period end unchanged |

An early renewal starts at the current period's end. Its grant belongs to the future period and cannot be spent before that period begins. No automatic renewal or top-up order exists. Published plan rows are immutable. Prices are integer paise; tax display/invoicing still needs commercial approval.

## HTTP routes

All responses use `Cache-Control: no-store`; private routes require verified session and mutation routes require same-origin requests. Owner is derived from the session. The browser never supplies amount, credit delta, expiry, payment state, or provider truth.

| Route | Input | Response |
|---|---|---|
| `GET /api/v1/passes` | Session | `{tier,current,upcoming,credits,orders,checkoutAvailable}`; `tier` is `free`, `plus` or `pro` |
| `POST /api/v1/passes/orders` | `{clientKey: UUID,purpose:'base'\|'renewal'\|'upgrade',tier:'plus'\|'pro'}` | `{orderId,providerOrderId,keyId,amountPaise,state:'ready'}` or `202 {orderId,state:'preparing'}` |
| `GET /api/v1/passes/orders/:id` | Owned order UUID | `{orderId,state,refundState,providerOrderId,amountPaise,tier,purpose,createdAt}`; reconciles provider capture when pending |
| `POST /api/v1/passes/confirm` | `{orderId,paymentId,signature}` | `{orderId,state}` after signature plus independent provider capture verification; `202 pending` preserves original order |
| `POST /api/v1/passes/refunds` | `{orderId,reason}` | `{orderId,refundState:'requested'}` for an owned captured order |
| `POST /api/v1/passes/refunds/:id/approve` | Finance/admin session | `{orderId,refundState:'approved'}` after dependent-pass checks |
| `POST /api/v1/passes/refunds/:id/submit` | Finance/admin session | `{orderId,refundState:'submitted'}`; uncertain provider outcomes stay submitted for reconciliation, never automatic duplicate submit |
| `POST /api/v1/passes/webhook` | Razorpay raw body and signature/event headers | Deduplicates event ID, verifies captured payment or full processed/failed refund with provider before ledger mutation |

The `clientKey` must be generated once per purchase intent and reused after browser closure. One pending order per account prevents conflicting charges. A captured stale purchase becomes `refund_due` and receives no entitlement; staff must approve and submit a full refund. Provider order creation stuck in `creating`, uncertain refund submissions, and dependency conflicts require an operator reconciliation workflow before sales can open.

## Server consumption

`getV1Entitlement(userId)` in `src/lib/v1-entitlements.ts` returns `{tier,periodId,startsAt,endsAt,credits}` from the half-open current period; it throws on database failure. It never reads old cohorts. Check this at each paid request, including when a background expiry job is down.

`v1_pass_reserve_credit(p_user uuid,p_request uuid)` atomically debits one text credit under an account lock and returns the active period ID. `v1_pass_release_credit(p_user uuid,p_request uuid)` appends a one-credit release once for terminal failure. Both are service-role only. Reuse one durable AI request UUID on retries; do not re-run a terminally released request. AI provider cost caps and unknown-outcome reconciliation remain separate work.

## Verification and remaining gates

`node --test tests/v1-passes.test.mjs` exercises draft-plan gating, adult status, idempotent purchase, exact Plus/Pro/upgrade amounts and grants, consecutive renewal, stale capture, refund transitions, credit reservation and RLS function lockdown in PGlite. It does not prove Supabase Auth/PostgREST policies or actual Razorpay test-mode callbacks, provider refunds, charge receipts, tax treatment or an operator recovery screen. All related V1 UAT rows remain **Not run** until staging evidence is recorded.
