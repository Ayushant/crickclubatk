# Atkind Play V1 test report

**Status:** no V1 P0 acceptance test has passed. The attached UAT workbook lists 59 P0 tests, all initially `Not run`; [the matrix](REQUIREMENTS_MATRIX.md) carries each ID and intended evidence. G6 remains pending.

The previous Cricket Club foundation passed nine local PGlite tests, type checking, lint, a webpack production build and limited public browser viewport checks. Those tests cover a different offer and must not be counted toward the six-tool V1 acceptance criteria.

Local engineering checks on 4 December 2026: Focus added six PGlite tests covering Free task limit, overlap, adult/ownership checks, idempotent completion, persisted timer pause/resume and habits; all passed. CricBuddy draft plan migration has one PGlite constraint test; it passed. The combined suite had 15 passing tests before CricBuddy was added (nine old plus six Focus). The new Focus UI and API compiled in a production build. These are local checks, not V1 staging UAT or specialist content approval.

The Focus/pass integration added a seventh Focus test: an active V1 Plus period allows more than three tasks, and revocation restores the Free limit. All seven Focus tests passed. Lint and type checking passed after the Focus and CricBuddy UI changes. A local Chrome screenshot at 390px verified that `/tools` rendered six routes with no visible horizontal overflow; this is a single viewport check, not the full UX UAT matrix.

The full `npm test` run completed on 4 December 2026: **44 passed, 0 failed**. This includes 9 prior Cricket Club tests and 35 new V1 tests across pass lifecycle, AI queue, CricBuddy plans, Focus, FitCoach/Fuel, Cricket IQ/Matchroom and Explore. `npm run lint`, `npm run typecheck`, and `git diff --check` passed. Local Chrome checks found no horizontal overflow on `/passes` at 320/390/768/1440 and `/tools` at 320/390/768/1440. These results do not change any of the 59 staging UAT statuses.

The final `npm run build --webpack` completed with all V1 routes present. An additional PGlite smoke run applied the launch core migration, all eight new `20261204` migrations in timestamp order, then the unpublished learning draft seed without error. This verifies schema composition, not a deployed Supabase environment.

Vercel preview `dpl_EgcSuJttxsrqApRS6HoL7xoSDh7M` in the kayushant-owned `atkind-play-v1-staging` project reached READY from the tested source files. Protected-deployment fetch returned HTTP 200 for `/tools` and `/passes`. No nonproduction Supabase/Auth, Razorpay test merchant or adult CricBuddy provider is configured there, so authenticated transactions and all 59 staging UAT cases remain unverified.

For each new slice, record command, environment, fixtures, actual outcome and artifact here. Required full verification includes separate Supabase RLS/auth, Razorpay test-mode capture/refund/replay, real CricBuddy adult provider, browser flows at 320/375/390/768/1024/1440, keyboard/zoom/Hindi, load at 50 readers and 10 concurrent AI requests, backup restore and failure recovery.
