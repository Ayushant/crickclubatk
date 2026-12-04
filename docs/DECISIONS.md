# Atkind Play V1 decisions and open questions

**Recorded:** 4 December 2026. “Adopted” below means an engineering direction supported by the latest user directive and supplied specifications; it does not mean implemented, commercially approved or production-ready. Business decisions remain pending at the workbook's founder gates.

| ID | Status | Decision and reason | Consequence / evidence needed |
|---|---|---|---|
| D-01 | Adopted | Keep Atkind Play in independent `Ayushant/crickclubatk` repository, application, database, auth and deployment. The latest directive explicitly overrides the technical document's instruction to extend CricBuddy. | Do not migrate or write the existing CricBuddy repo, Supabase project or Vercel project. CricBuddy integration is later server-to-server. |
| D-02 | Adopted target; not migrated | Treat Free/Plus/Pro as a new V1 offer rather than relabel the existing Club/Player/Circle fixed-cohort offer. Their terms, prices, credits and benefits conflict. | New additive pass model and UI are required. Keep old cohort sales disabled. Founder confirms new offer under release gate G1. |
| D-03 | Adopted target; business rule needs sign-off | V1 uses authenticated Free, Plus ₹199/30 days with 10 text AI credits, Pro ₹399/30 days with 30, and Plus→Pro ₹200 for +20 credits without changing the current end time. No automatic renewal. | Implement server-authored immutable snapshots and tests for expiry, upgrade, early consecutive renewal and refund dependencies. Confirm exact start rule and tax treatment before charging. |
| D-04 | Adopted | Preserve existing tables and add V1 tables/migrations. Existing `memberships` and `plan_versions` require `cohort_id`; repurposing them would corrupt old invariants and tests. | Inventory any real data, design new pass-period keys, run isolated Supabase migration/RLS tests, and use reviewed forward migrations. No destructive reset. |
| D-05 | Adopted | Keep a modular Next.js monolith with Postgres-backed durable jobs. The six tools share identity, entitlement and progress, while their business rules remain domain-specific. | Implement bounded leases/retries/dead-letter visibility and request-time authorisation. Avoid separate tool apps and duplicated authentication. |
| D-06 | Adopted | Use deterministic, versioned, reviewed catalogue output for FitCoach, Fuel, Focus, Cricket IQ and Matchroom. Only CricBuddy invokes the external AI service. | The UAT content inventory is not supplied. Drafts may be authored but cannot publish until qualified review, rights and language checks. Prior result versions remain readable. |
| D-07 | Adopted | Keep CricBuddy independent behind a server-only adult contract with opaque identifiers and idempotent requests. The existing `/api/coach` endpoint lacks required cost/idempotency metadata and has youth-oriented logic. | Maintain honest unavailable state until adult provider contract, provider permissions, actual usage/cost and failure tests pass. Do not share its database or expose service secrets. |
| D-08 | Adopted | Use trusted server orders, Razorpay capture verification, webhook/business idempotency and an append-only credit/payment ledger. Refund processing must use provider-confirmed status and explicit entitlement reversals. | The current repo has only refund requests and a cohort payment foundation. No V1 sales until provider test mode, refunds, reconciliation and UAT pass. |
| D-09 | Adopted | Use adult-only direct accounts. Parent-led material describes the adult's own learning; no identifiable child profile, child media or youth AI processing. | Age declaration is not identity verification. Youth participation needs a separate approved legal/safeguarding implementation. |
| D-10 | Adopted | Keep production, staging and development isolated. The current `crickclubatk.vercel.app` deployment is a public preview of unfinished code under `kayushant@gmail.com`. | Create independent Supabase staging/production, environment variables, email/merchant/adult AI configuration, monitored jobs, backups and a staging UAT release gate. GitHub login connection is still needed for automatic deploys. |
| D-11 | Adopted evidence rule | Treat the revenue workbook as a scenario model, not proof of margin. It assumes ₹1 attributable AI cost per credit, 18% illustrative output GST, 3% refund reserve, 20% unconfirmed creator share, 2% gateway fee plus fee GST, ₹2/free MAU and tier-dependent fixed overhead. | Cached weighted price ₹239, 14 credits, paid contribution about ₹114.46 and 10k-MAU break-even conversion about 9.45% are conditional forecast outputs. Verify actual costs, tax, merchant fees, creator agreement, support and free load before pricing sign-off. |
| D-12 | Adopted release rule | All 59 workbook P0 UAT cases and gates G1–G9 start unapproved; a successful build or 200 response is not release evidence. | Collect staged role/payment/provider/content/accessibility/load tests. Founder approves the production pilot after no critical/high defects and measured 50-reader/10-AI load. |

## Material conflicts requiring explicit resolution

1. **Commercial offer:** Earlier Cricket Club request and current code define Club/Player/Circle at ₹199/₹499/₹1,499 with fixed dated cohorts, club events, clinic capacity and human review. New supplied PRD/technical/revenue/UAT specify Free/Plus/Pro at ₹0/₹199/₹399 with rolling 30-day passes and six native tools. The latest directive names the supplied documents as V1 source of truth, but founder G1 is still pending. Do not take payments for either offer until the founder confirms the V1 offer and treatment of the old code/data.
2. **CricBuddy location:** The supplied technical document says to inspect and extend the existing CricBuddy repository. Latest user directive Section 3 forbids that and requires a separate Atkind Play project. Follow the explicit correction.
3. **Timeline versus release evidence:** The technical document sets a five-day agency target and pilot up to 300, while the UAT workbook marks every test “Not run” and every gate “Pending.” Treat dates/caps as proposed constraints; do not infer acceptance.
4. **Responsive matrix:** UAT-055 lists 320, 375, 768, 1024 and 1440 px. The latest directive additionally requires 390 px. Test all six sizes.

## Founder and external decisions still needed

| Question | Owner | Blocks |
|---|---|---|
| Confirm V1 Free/Plus/Pro prices, benefits, upgrade, rolling start and renewal rule; decide legacy Club/Player/Circle treatment | Founder/product | Final entitlement schema, public offer and payment tests |
| Confirm legal entity, approved terms/privacy/refunds, GST classification and inclusive pricing | Founder/counsel/accountant | Checkout, receipts, deletion handling |
| Supply independent Supabase staging/production projects, least-privilege access, backup owner and sender domain | Infrastructure/operations | Connected auth, RLS, email and restore tests |
| Supply Razorpay sandbox/live access, webhook/refund rights and real fee schedule | Founder/payments | Payment/refund UAT and margin validation |
| Approve adult CricBuddy service contract, cost ceiling, provider permissions and actual billable telemetry | CricBuddy owner/founder | Paid AI, budget promise and sales |
| Supply or approve qualified cricket/fitness/nutrition reviewers, original content rights, EN/HI critical copy and Explore sources | Founder/editorial/reviewers | Publishing six tools and Explore |
| Name moderation/support/incident owners, launch cap, budget and founder design/release sign-off | Founder/operations | Controlled pilot |

Do not treat a spreadsheet assumption, draft activity, test fixture, deployed preview or an unchecked release-gate cell as approval.
