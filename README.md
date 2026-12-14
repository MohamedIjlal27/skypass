# SkyPass

Companion app for Aurora Air, a fictional airline. Built as an enterprise-style reference for hybrid + native mobile architecture, security and DevSecOps.

> Status: **Phase 6 of 7** (workspace, design system, CI, sign-in and biometric plugin, offline trips and boarding pass, live flight status, disruption assistant). The full README (problem statement, screenshots, demo script) lands in phase 7.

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
