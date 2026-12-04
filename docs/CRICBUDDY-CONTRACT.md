# CricBuddy adult service contract

The existing `Ayushant/cricket` repository and production Vercel `cricbuddy` deployment were inspected read-only. Its `/api/coach` accepts a Supabase user bearer token and `{message, profile, conversation, mode}` and returns `{text, source, remainingToday, dailyLimit}`. Its current prompt and profile model include youth use, and the response does not carry attributable provider cost or an idempotency outcome. The new paid member-credit worker must not call that endpoint as if it fulfilled this contract.

The required server-to-server adapter accepts `POST` at `CRICBUDDY_ENDPOINT` with bearer `CRICBUDDY_API_KEY` and `Idempotency-Key` equal to the durable request UUID:

```json
{"request_id":"uuid","question":"adult cricket question","max_cost_paise":100,"audience":"adult"}
```

Success must return exactly attributable usage, with a stable response on retry with the same request ID:

```json
{"answer":"bounded answer","provider":"provider name","model":"model id","billable_units":123,"cost_paise":42,"pricing_version":"version"}
```

The service must enforce adult-only processing, provider permissions, bounded output, a true maximum spend, and stable idempotent retries. It must not return child-directed coaching or claim video analysis. If the provider accepted a request but its result is unknown, the club keeps the credit reserved for reconciliation. `CRICBUDDY_CONTRACT_VERSION=adult-v1` is an explicit operator assertion after this contract is implemented and tested. The ₹1 per redeemed credit is only a target until observed spend supports it.
