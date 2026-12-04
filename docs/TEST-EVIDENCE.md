# Test evidence — 4 December 2026

## Checks passed

- `npm run typecheck` — passed.
- `npm run lint` — passed with no errors or warnings after fixes.
- `npm test` — 9 tests passed. PGlite applied both migrations and verified seat holds, duplicate fulfilment, all three upgrade deltas, AI credit concurrency, a refund followed by delayed capture, adult declaration enforcement, and reopening a guided milestone without another debit.
- `npm run build` — Next.js 16.5.0 production build passed with webpack. The default Turbopack build could not bind its internal sandbox port in this environment, so the package script pins webpack.
- `node scripts/visual-check.mjs` — Chrome captured public homepage, membership, sample, calendar, and login at 320, 375, 768, 1024, and 1440px. `evidence/visual-check.json` records no horizontal overflow or dead `href="#"` links. The sample reflection survived reload and keyboard focus advanced. Screenshot files are in `evidence/screenshots`.

## Not yet verified

- Supabase Auth and RLS against a dedicated nonproduction project.
- Razorpay sandbox capture, webhook, duplicate/out-of-order events, refund provider API, and mobile UPI recovery.
- Actual CricBuddy adult contract, spend reporting, unknown-outcome reconciliation, and provider permissions.
- Authenticated member, coach, finance, and admin browser flows at all requested widths.
- Accessibility audit at 200% zoom, screen readers, Hindi, and real mobile devices.
- Email delivery, scheduled workers, backups/restores, production performance, and production deployment.
