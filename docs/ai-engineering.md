# AI in this project

AI was used as a pair programmer for this repository (Claude, through Claude Code), and the product contains two
optional AI features. This page says exactly where, and what guards each one.

## How the code was built

- **Authorship.** Most code and docs were drafted by Claude from a written brief, in phases, with a human reviewing
  and steering. Commits are made under the repository owner's name; this page, not the commit trailers, is the record of AI use.
- **Verification over trust.** Each phase was checked by running lint, unit tests, builds, native unit tests, and the
  app in a browser against the real API. Several real bugs were found that way and fixed (CORS blocking `PATCH`,
  a Nest DI break from an automated lint fix, strings missed by a scripted edit that the e2e test then caught).
- **What was not verified**, and is said so in the README and checklist: Keycloak import, real Redis/BullMQ, on-device
  SQLCipher/Keystore/biometrics, a live model call, GitHub Actions runs.

## AI features in the product

| Feature                      | Default                                                                                         | Guard rails                                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Disruption assistant wording | **Off.** Rule-based text is used unless `ANTHROPIC_API_KEY` is set.                             | The _options_ always come from deterministic rules (`planRecovery`); the model only words them. It receives flight facts only, no personal data. Its text must pass a grounding check (only known flight numbers/times) or the rules text is used. 6 s timeout and fallback on any error. The UI labels which source wrote the text. |
| PR review comment            | **Off.** Needs repository variable `AI_REVIEW_ENABLED=true` and the `ANTHROPIC_API_KEY` secret. | Advisory only. Runs on `pull_request` (never `pull_request_target`) and skips forks. The diff is truncated to 60 kB and scrubbed of key-shaped strings before it leaves the runner. The comment says it is AI output and that human review is still required.                                                                        |

Both paid features are opt-in; nothing calls a paid API unless you configure it.

## Working agreements

- Comments explain _why_; AI-generated boilerplate and placeholder code are deleted, not kept.
- A change that only an AI reviewed is not reviewed.
- Prompts for product features live next to the code (`anthropic-advisor.ts`, `tools/ai-review/review.mjs`) and are covered by tests that use stubs, not the live API.
