# SkyPass

Companion app for Aurora Air, a fictional airline. Built as an enterprise-style reference for hybrid + native mobile architecture, security and DevSecOps.

## The problem

Airline apps fail travellers exactly when they need them: at a gate with no signal, or in the middle of a
cancellation. SkyPass is a companion app built around those moments: trips and the boarding pass work offline,
flight changes arrive live, and when a flight is disrupted an assistant lays out the traveller's real options.

It is also a reference for how to structure a serious hybrid mobile product: clean layering enforced by lint,
a contract-first API, native plugins where the platform matters (Keychain/Keystore, biometrics), a security
checklist with evidence, and a delivery pipeline.

| Sign in                           | Trips                           | Boarding pass                           | Arabic (RTL)                           |
| --------------------------------- | ------------------------------- | --------------------------------------- | -------------------------------------- |
| ![](docs/screenshots/01-sign-in.png) | ![](docs/screenshots/03-trips.png) | ![](docs/screenshots/08-boarding-pass.png) | ![](docs/screenshots/16-trips-arabic.png) |

All 18 walkthrough screens, in order, are in [`docs/screenshots`](docs/screenshots) ([contact sheet](docs/screenshots/_contact-sheet.png)).

## What it does

- **Sign in** with OIDC authorization code + PKCE (Keycloak), biometric unlock backed by a custom Swift/Kotlin plugin ([ADR 5](docs/adr/0005-authentication-and-token-storage.md)).
- **Offline-first trips** in an encrypted SQLite store; edits made offline queue and sync with three-way merge and backoff ([ADR 6](docs/adr/0006-offline-first-trips.md)).
- **Boarding pass** as an IATA BCBP QR code, rendered as SVG, with a brightness boost at the gate.
- **Live flight status** over SSE, fed by BullMQ + Redis pub/sub ([ADR 7](docs/adr/0007-live-flight-status.md)).
- **Disruption assistant**: rules decide the options; an optional LLM only words them, grounded and labelled ([ADR 8](docs/adr/0008-ai-disruption-assistant.md)).
- **English and Arabic** with live RTL switching, WCAG 2.2 AA checked by axe in both ([ADR 9](docs/adr/0009-i18n-privacy-observability.md)).
- **Privacy**: analytics are off until the traveller opts in, and structurally cannot carry personal data.

## Status

All seven phases are built. What is verified and what is not:

| Verified here                                                                                                                              | Not verified here                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Lint, unit tests (domain 32, design system 30, utils 5, data-access 3, API 70, mobile 83), builds, format, `npm audit` (0 vulnerabilities) | GitHub Actions runs (workflows are written, never executed)                  |
| Playwright e2e (5) against the real API: sign-in, offline edit and sync, boarding pass, axe in EN and AR                                   | Keycloak realm import (no Docker available); e2e uses a stand-in IdP         |
| Native unit tests: XCTest (9), JUnit (9); Android debug build and iOS simulator build                                                      | SQLCipher, Keystore, biometrics, brightness and FLAG_SECURE on a real device |
| Redis bus with `ioredis-mock`; SSE end to end in-process                                                                                   | Real Redis and BullMQ; a live Anthropic call; Appium specs (skeleton only)   |

Known gaps are listed in the [security checklist](docs/security-checklist.md): no certificate pinning, no
refresh-token rotation, no mobile crash reporting.

## Architecture

```mermaid
flowchart LR
  subgraph mobile[apps/mobile · Ionic + Angular + Capacitor]
    P[presentation] --> A[application] --> D[(libs/domain)]
    I[infrastructure] --> A
  end
  DS[libs/design-system] --> P
  DA[libs/data-access<br/>generated from OpenAPI] --> I
  DA -.types only.-> API
  I -- HTTPS --> API[apps/api · NestJS]
  API --> D
```

| Project              | Tags                              | May depend on                 |
| -------------------- | --------------------------------- | ----------------------------- |
| `apps/mobile`        | `scope:mobile` `type:app`         | ui, domain, data-access, util |
| `apps/api`           | `scope:api` `type:app`            | `scope:shared` only           |
| `libs/design-system` | `scope:mobile` `type:ui`          | util                          |
| `libs/domain`        | `scope:shared` `type:domain`      | util                          |
| `libs/data-access`   | `scope:shared` `type:data-access` | domain, util                  |
| `libs/shared-utils`  | `scope:shared` `type:util`        | nothing                       |

Decisions are recorded in [`docs/adr`](docs/adr).

## Run

Node 22+ (the SQL store tests use `node:sqlite`).

```bash
npm install
docker compose up -d keycloak redis   # realm `skypass`, demo user amira / skypass-dev
AUTH_ISSUER=http://localhost:8080/realms/skypass CORS_ORIGINS=http://localhost:4200 REDIS_URL=redis://localhost:6379 npm run api   # omit REDIS_URL to run in-process
npm start          # mobile app on http://localhost:4200
npm run storybook  # design system on http://localhost:4400
```

Native builds (Capacitor 6). Run `SKYPASS_DEV=1 npx cap sync` in `apps/mobile` for a debug build that may talk to plain-HTTP localhost; on an Android emulator also run `adb reverse tcp:8080 tcp:8080 tcp:3000`.

```bash
npx nx run secure-auth:test-android   # JUnit (needs JDK 17 and the Android SDK)
npx nx run secure-auth:test-ios       # XCTest for the Swift core
```

## Check

```bash
npm run lint
npm test
npm run build
npm run format:check
npm run generate:client   # after editing libs/data-access/openapi/skypass.yaml
```

## End-to-end and quality gates

```bash
npx nx build api && npx playwright test          # browser e2e (starts the stand-in IdP, API and app)
node tools/kpis/collect.mjs                      # bundle and API latency vs budgets -> docs/kpis
node --test tools/ai-review/review.spec.mjs      # PR-review scrubber tests
```

CI ([ADR 4](docs/adr/0004-ci-pipeline.md)): lint, test, build, Storybook, native tests, Semgrep, CodeQL, dependency
audit, gitleaks, ZAP DAST, Playwright, KPI budgets, and Sonar (when `SONAR_ENABLED=true`). The AI PR review is opt-in; see [docs/ai-engineering.md](docs/ai-engineering.md).

## Optional, paid or external services

Nothing here is required to run the app. Each is off until configured:

| Setting                                               | Effect                                                     |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| `ANTHROPIC_API_KEY`                                   | AI wording for the disruption assistant (paid per request) |
| `REDIS_URL`                                           | Redis + BullMQ instead of in-process events                |
| `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`           | API error reports and traces                               |
| `AI_REVIEW_ENABLED`, `SONAR_ENABLED` (repo variables) | AI PR review, SonarCloud gate                              |

## Demo script (about five minutes)

1. `docker compose up -d keycloak redis`, start the API and `npm start`; open http://localhost:4200 and sign in as `amira` / `skypass-dev`.
2. **Trips**: three bookings; AUR 204 is already delayed. Decline the analytics prompt to show it is opt-in.
3. **Offline**: open AUR 118, go offline in dev tools, change the meal. A banner shows the pending change; reconnect and watch it sync.
4. **Boarding pass**: open it; the QR is a BCBP string built in `libs/domain`.
5. **Live status**: cancel AUR 204 as operations (client credentials with `ops:write`):
   `POST /api/ops/flights/AUR%20204/status {"status":"cancelled"}`. The open app shows an alert without refreshing.
6. **Assistant**: open the cancelled trip, "Get help", and rebook onto AUR 206. The boarding pass is replaced.
7. **Arabic**: Account, then the language switch. Layout mirrors and dates, plurals and the assistant text change language.
8. **Architecture**: try importing `infrastructure` from `application`; lint fails. Then show `docs/security-checklist.md`.

## Documentation

[ADRs](docs/adr) · [Security checklist (MASVS)](docs/security-checklist.md) · [AI engineering](docs/ai-engineering.md) · [KPI report](docs/kpis/index.html)
