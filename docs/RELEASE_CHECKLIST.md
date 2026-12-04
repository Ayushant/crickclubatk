# Atkind Play V1 release checklist

**Decision: HOLD.** The existing `crickclubatk` URL serves the earlier Cricket Club preview with payments disabled. The new V1 source has a separate protected Vercel preview in the kayushant account; it is not an integrated staging acceptance environment or a production release. Its checkout and text AI are disabled.

- [ ] G1 Scope and commercial approval: Free/Plus/Pro, prices, 30-day periods and exclusions.
- [ ] G2 Independent architecture, CricBuddy contract/provider eligibility and cost baseline accepted.
- [ ] G3 Editable Stitch design and all critical states approved.
- [ ] G4 Original content, qualified review, rights, safety, bilingual copy, age and legal policies approved.
- [ ] G5 Independent staging integrations: Supabase, email, Razorpay test mode, adult CricBuddy, embed fallback.
- [ ] G6 All 59 P0 UAT checks pass in staging with evidence; zero open critical/high defects.
- [ ] G7 Actual AI/free-user costs and 50-reader/10-AI load measured against budget.
- [ ] G8 Backup/restore, rollback, staff/moderation/incident owner and explicit live release approval.
- [ ] G9 Founder-owned repository, design sources, API/migration docs, test artifacts and handover complete.

Do not enable live charges or promote V1 to production to demonstrate a feature. A missing dependency keeps the affected capability and sales unavailable.
