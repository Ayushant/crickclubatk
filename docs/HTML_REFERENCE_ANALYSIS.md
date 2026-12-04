# Supplied HTML reference analysis

The four pasted files are static HTML design references, not application logic. They use a shared pale-green / deep-field-green palette, Newsreader headings, Manrope UI text, a five-destination rail/bottom navigation, and compact rounded surfaces. The first file is a Home composition, the second is Focus, and the final two are alternative pass compositions. The fourth pass file uses the correct Atkind Play name and fictional Matchroom scope; it supersedes the third file's local-net/booking description.

| Reference | Implemented route | Real data and behaviour |
|---|---|---|
| Home | `/play` | Account name, active V1 pass, text credit balance, today's Focus tasks, completion count; Skip/Undo persists separately from task completion. The next action comes from an open task or links to CricBuddy. No sample task or cricket booking is invented. |
| Focus | `/tools/focus` | 15/25/50-minute persisted timer, task CRUD and completion, overlap override, Free three-task limit; paid habits load and mark through the existing API. |
| Passes | `/passes` | Free/Plus/Pro comparison, live pass status when available, ₹199/₹399 and ₹200 upgrade rule; checkout stays disabled while provider and approval gates are incomplete. |

The HTML's inline JavaScript changed checkboxes only in the page. The implementation calls authenticated server APIs backed by additive Supabase migrations. User-specific state is never inferred from the static reference's illustrative names or sample schedule.

## Remaining integration

The new `20261205100000_atkind_home_skips.sql` migration must be applied after the existing ten migration files in a separate Atkind Play staging project. Supabase access to `fkdevksiocbxxctzxtwb` is still denied to the connected integration. The CricBuddy text AI queue is implemented but remains disabled until an eligible adult provider, cost controls and worker secret are configured. Razorpay checkout is also disabled pending merchant and policy checks. None of these local changes constitute a passed staging UAT case.
