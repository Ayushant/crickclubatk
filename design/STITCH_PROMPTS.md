# Atkind Play V1 — Stitch design source

Stitch project: `projects/1860178187065830443` (private). These prompts are editable design inputs, not approved production screens. The founder approval gate G3 remains pending.

Generated editable screens on 4 December 2026:

| Screen | Stitch screen resource |
|---|---|
| Mobile Home | `projects/1860178187065830443/screens/d6f3a6b3c2de4fd2bb75d5acbc89b315` |
| Desktop Tools | `projects/1860178187065830443/screens/d98bea0ac6de4564aa357ff777778cb3` |
| Mobile Focus | `projects/1860178187065830443/screens/2fa3a78187e4432e96b4901b084d2e91` |
| Desktop Membership and checkout | `projects/1860178187065830443/screens/6eac432841bf4633a5d245ae5f07d676` |

Shared Stitch design system: `assets/5bf5e7106ef04d79b8b9807a21b1bd43` (`Clubhouse & Court`). Visual review and founder approval remain pending.

PNG review exports are in `design/stitch/`. The first Focus and membership generations included unsupported copy; the two resources above are regenerated corrections. The corrected Focus image still illustrates a Stop control beside an unstarted timer, so it remains a design draft. The functional app decides timer controls from persisted session state.

## Shared direction

Design a premium, mobile-first Indian sports and lifestyle product with six native tools: CricBuddy, FitCoach, Fuel, Focus, Cricket IQ and Matchroom. Warm canvas `#F7F5EF`, white panels, ink `#18231D`, forest-green actions `#173F35`, muted green `#E7EEE6`, restrained ochre `#D8A44D`. Editorial Newsreader headings and Manrope body. Clear hierarchy, purposeful whitespace, 44px touch targets, visible focus, strong contrast, honest states. No gradient orbs, glass, generic AI robots, fake testimonials, hardcoded progress, or decorative dashboard charts. Navigation: Home, Tools, Explore, Progress, Profile. All six tools share one account and visual language but have distinct task-focused screens. Adult accounts only. Free/Plus/Pro are 30-day passes, priced ₹0/₹199/₹399; no recurring charge.

## Mobile Home

Create a 390px mobile Home screen for a returning adult with explicit interests in cricket practice and productivity. A compact personalized greeting, one dominant useful next action, an editable Today list with 1–3 real actions, a clear path to all six tools, recently used and favourite tools, and quiet honest progress. Bottom nav has five labelled items. Show Free tier without inventing a purchase, coach result or activity completion. Use actual-looking interface copy but no fictional user data or metrics. Include a skipped action affordance and one contextual premium explanation without a disruptive paywall.

## Desktop Tools

Create a 1440px desktop Tools index with a 232px left rail and compact header. Six native tools are grouped by user need, each immediately launchable. Give each a purposeful description and a small unique visual cue; do not make equal generic cards. Show Free/Plus/Pro access honestly, a useful sample route, and no installation or separate-app language. Include a narrow secondary area for an editable Today plan, without social feed dominance.

## Mobile Focus

Create a 390px mobile Focus screen with Today tasks, add/edit controls, a focus timer with 15/25/50-minute presets, start/pause/resume/stop states, and optional habits for paid members. The default free state allows up to three tasks and a working timer; explain Plus limits plainly. Show overlap warning with explicit override, refresh-safe timer status, clear loading/error/retry state, and no fake productivity score. Keep the interface quiet and concentrated.

## Desktop Membership and checkout

Create a 1440px desktop membership screen comparing Free, Plus ₹199 and Pro ₹399 for 30 days from verified payment capture. Plus has 10 text AI credits and Pro 30; Free has zero. Plus-to-Pro upgrade is ₹200 and adds exactly 20 credits without changing expiry. No automatic renewal, no top-up and no hidden tax above displayed total. Include genuine sample links, a clear refund policy link and an unavailable checkout state when provider or reviewed content is not configured. Do not imply a live payment has occurred.
