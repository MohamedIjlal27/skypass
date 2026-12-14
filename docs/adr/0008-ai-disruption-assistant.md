# 8. AI disruption assistant

Status: accepted

## Context

When a flight is delayed or cancelled, travellers need to know what they are entitled to and what they can do, quickly and correctly. A language model is good at explaining; it is a poor source of entitlements, flight numbers or money. A wrong "you will get a full refund" is a liability, and a prompt like "pick me a flight" is an injection and hallucination risk. The brief also says to ask before adding any paid service.

## Decision

**The rules decide, the model only words.** `planRecovery` (pure, in `libs/domain`, unit-tested) produces everything the traveller can do: rebook onto named alternatives, meal voucher, refund, hotel, with Aurora Air's (fictional) thresholds. A `RecoveryAdvisor` turns that plan into a short explanation:

- `RulesAdvisor` — template text. Always available, free, deterministic. This is the default.
- `AnthropicAdvisor` — optional rewrite by a Claude model. Active only when `ANTHROPIC_API_KEY` is set (model from `ASSISTANT_MODEL`, default `claude-haiku-5-5`); with no key nothing leaves the server and nothing is billed.

**Guardrails around the model.**

- It receives only facts and option kinds: flight number, route, status, delay, option list. No name, booking reference, boarding pass or contact data.
- The input is system-generated; there is no free-text field from the traveller, so there is no prompt-injection path from the user.
- Its answer must pass `isGrounded`: no flight number outside the plan, no amounts or percentages, at most 600 characters. Otherwise it is discarded.
- Any error, timeout (6 s) or ungrounded output falls back to the rules text, so the feature never depends on the model.
- The API labels the source (`rules` or `ai`) and the app shows it, so AI wording is never presented as human or as policy.

**Actions need a human and the rules.** `POST /bookings/{id}/rebook` re-runs the rules and accepts only a flight they currently offer, with `If-Match` concurrency. The app asks for confirmation first. A client cannot rebook to an arbitrary flight, and the model cannot cause a rebooking at all.

**Offline.** Options depend on live schedules, so the screen requires a connection and says so; the trip itself stays available offline.

## Alternatives considered

- **Model chooses options (tool use / agent).** More flexible, but entitlements and money would rest on non-deterministic output. Rejected for anything that has consequences.
- **Free-text chat.** Larger prompt-injection and abuse surface, and it needs moderation and cost controls. Deferred.
- **No model at all.** Safest, but the explanation quality and tone are the part a model improves, so it is kept as an opt-in.
- **Send full context for better answers.** Rejected on data-minimisation grounds.

## Consequences

- The AI path is unit-tested with a stubbed HTTP client but was never run against the real API (no key, and spending needs the owner's approval).
- Policy changes are a code change in one tested function, which is the point.
- Rebooking keeps the seat label; a real system would reassign inventory.
- For cost control in production: add a per-user rate limit and cache by plan hash (identical plans give identical wording).
