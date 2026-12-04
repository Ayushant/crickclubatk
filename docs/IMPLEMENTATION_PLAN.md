# Atkind Play V1 implementation plan

**Branch:** `atkind-play-v1`. **Release posture:** hold. This plan is governed by [requirements](REQUIREMENTS_MATRIX.md) and the 59 P0 rows in the supplied UAT workbook. The currently deployed Cricket Club site is a separate, earlier preview and is not evidence that V1 works.

| Slice | Exit condition | Current state |
|---|---|---|
| Discovery | All five supplied files read, conflicts recorded, 59 tests traced, missing `00_START_HERE.txt` recorded | In progress |
| Design | Editable Stitch prototype for mobile/desktop Home, all six tools, purchase and error states; founder approval G3 | In progress; approval pending |
| Identity and plans | Independent adult Free accounts, goals/language, rolling 30-day Plus/Pro passes and exact server-side entitlements | Not started for V1 |
| Native tools | FitCoach, Fuel, Focus, Cricket IQ, Matchroom, and CricBuddy module each has validated operation, persistence, next action and tested access | Focus backend in progress; others not started |
| Shared Home and Explore | User-controlled daily actions, deduplicated progress, public rights-reviewed Explore and adult interactions | Not started for V1 |
| Commerce and AI | Test-mode capture/refund lifecycle, exact credits, real independent CricBuddy contract, spend limits | Blocked by merchant/provider inputs; engineering incomplete |
| Operations | Scoped roles, content review, finance/moderation, support, privacy, monitoring and audit | Existing partial Cricket Club code only |
| Verification and release | Every P0 passes in independent staging; load/restore/security evidence; G1–G9 sign-off | Not started |

Work in dependency-aware vertical slices. Keep old cohort tables and code intact until the new pass model, data history and rollback have been verified. Do not promote this branch to the public production project without the documented founder gate. Use a new Supabase project or isolated branch; never apply these migrations to CricBuddy's database.

## Current priority

1. Finish traceability and editable design prototypes.
2. Implement Focus as the first independent adult Free tool, with durable task and timer data and tests.
3. Add V1 pass and entitlement model, then update paid tool gates. Preserve old cohort transactions for historical audit.
4. Build remaining deterministic tools around reviewed catalogue workflows; do not label draft content approved.
5. Complete test-mode commerce, provider integration, full UAT and staging release checks.
