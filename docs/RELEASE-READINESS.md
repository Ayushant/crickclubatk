# Release readiness

**Status: HOLD — do not sell or publish a paid cohort.** `PAYMENTS_ENABLED=false` by default. The public site and sample activity can be reviewed locally.

## External decisions and configuration

| Need | Owner | Blocks |
|---|---|---|
| Approved terms, privacy, refunds, exceptions, retention, tax treatment and business identity | Business/legal | Cohort publication, payment, deletion completion, invoices |
| Actual adult hosts, clinic rosters, schedules, cancellation terms and Circle submission calendar | Club operations | Honest programme offer and Circle service promise |
| Separate nonproduction Supabase project/branch and server secret key | Infrastructure owner | Auth, RLS, integration tests, generated live DB types |
| Razorpay test and production credentials, webhook setup, refund permissions | Payments owner | Capture/refund testing and launch |
| Adult-only CricBuddy service contract with cost and idempotency metadata | CricBuddy owner | Paid AI and AI credit guarantee |
| Transactional email sender, support contact and notification templates | Operations | Public account access and receipts/reminders |

The connected Supabase project `cricket` currently contains the existing `cricbuddy_ai_usage` table. The connected Vercel `cricbuddy` project is a ready production deployment of `Ayushant/cricket`. Neither was modified. Their existence does not establish permission to use that production database or AI endpoint for this paid launch.

## Engineering work remaining

- Implement and test provider refund approval/submission/reconciliation and exact entitlement reversals. The current UI records requests only.
- Review and validate the ten guided milestone prompts with real cricket reviewers and the adult CricBuddy provider; the milestone UI and reservation paths are present but no real delivery has been verified.
- Finish AI job scheduling, bounded retry reconciliation, operator spend reports and alerts; current job route requires an external scheduler.
- Complete community pagination, member blocking, permitted edits/reactions, suspensions and appeals.
- Complete challenges, attendance, event reschedule/compensation, coach assignment and adult media upload with private storage scanning.
- Complete referral settlement, notification delivery/preferences, privacy deletion processing, revocable progress sharing, and full English/Hindi core copy.
- Add stable server-side rate limits, production CSP, security/abuse tests, authenticated Playwright flows, and real Supabase/Razorpay sandbox tests.
- Generate types from the actual migrated nonproduction Supabase schema; the local migration test is not a substitute.
- Prepare a Vercel preview in a dedicated project with nonproduction environment variables. No deployment was made to the existing CricBuddy production project.

## Go/no-go rule

Keep sales disabled until each item above is implemented or the real offer is explicitly narrowed and approved, then run the full workflow matrix against disposable fixtures. A successful static build is not a production approval.
