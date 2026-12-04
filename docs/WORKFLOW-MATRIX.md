# Workflow matrix

| Visible action | Role and eligibility | Server operation | Durable result | Verification |
|---|---|---|---|---|
| Try sample, save note | Public adult visitor | Browser local storage | Note on that device | Playwright save/reload |
| Sign in | Public visitor | Supabase OTP and callback | Verified auth session | Build only; external auth not configured |
| Join cohort | Verified adult, approved offer | `reserve_purchase`, Razorpay Order | Pending order and 10-minute seat hold | PGlite capacity test; provider sandbox pending |
| Confirm payment | Owner of original order | HMAC check, provider reconciliation, `fulfil_captured_order` | One membership and credit grants | PGlite duplicate fulfilment test |
| Upgrade/top-up | Active member, published offer | Server computes price/credit delta, reserves order | New immutable order | PGlite three upgrade paths |
| Complete activity | Active paid member, published route content | `save_activity_record` | One completion and editable reflection | Schema test; authenticated browser pending |
| Ask CricBuddy | Active member, credits, budgets and adult provider contract | `reserve_ai_text`, durable job | Credit reservation and AI request | PGlite concurrency test; provider integration pending |
| Book/cancel event | Active eligible member | `set_booking` with session lock | One booking status | Migration applies; integration test pending |
| Post/report | Active adult member | Authenticated community routes | Post/report row | Integration test pending |
| Submit human review | Active Coach Circle member | Authenticated review route | One review per membership | Integration test pending |
| Deliver review | Assigned coach | Staff role and assignment check | Feedback and audit event | Integration test pending |
| Request refund | Order owner | Authenticated request route | `requested` refund row | Provider workflow pending |
| Download data | Account owner | Server export | JSON download | Authenticated browser test pending |
| Request deletion | Account owner | Authenticated request route | Tracked request | Processing policy pending |
| Publish activity/cohort | Admin | Staff checks, readiness validation | Published state and audit event | Operator test pending |

This matrix does not claim the missing workflows are complete. See release readiness for launch blockers.
