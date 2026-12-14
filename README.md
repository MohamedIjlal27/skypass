# SkyPass

Companion app for Aurora Air, a fictional airline. Built as an enterprise-style reference for hybrid + native mobile architecture, security and DevSecOps.

> Status: **Phase 1 of 7** (workspace, design system, CI). The full README (problem statement, screenshots, demo script) lands in phase 7.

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

Node 20.11+.

```bash
npm install
npm start          # mobile app on http://localhost:4200
npm run api        # API on http://localhost:3000/api/health
npm run storybook  # design system on http://localhost:4400
```

## Check

```bash
npm run lint
npm test
npm run build
npm run format:check
npm run generate:client   # after editing libs/data-access/openapi/skypass.yaml
```
