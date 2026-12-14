# 0001. Nx monorepo, layered architecture and enforced boundaries

Status: accepted

## Context

SkyPass has two deployables (Ionic app, NestJS API) that share a domain model and an API contract. Architecture rules that live only in a wiki erode; they need to fail a build.

## Decision

One Nx workspace: `apps/mobile`, `apps/api`, `libs/{design-system,domain,data-access,shared-utils}`.

Two independent constraints are enforced by ESLint on every PR:

1. **Between projects** (`@nx/enforce-module-boundaries`), using two tag axes.
   - `type:` app → ui, domain, data-access, util · ui → ui, util · data-access → domain, util · domain → domain, util · util → util
   - `scope:` api → shared · mobile → mobile, shared · shared → shared
   - So the API can never import the design system, and the domain can never import an HTTP client.
2. **Inside an app**, by folder name (`no-restricted-imports`): `domain` ← `application` ← `presentation` / `infrastructure`. Presentation and infrastructure never import each other; they meet in the composition root (`*.routes.ts`, `*.module.ts`) where DI binds application ports to infrastructure adapters.

The domain model that both apps need (`libs/domain`) is framework-free TypeScript.

## Consequences

- A boundary violation is a red build, not a review comment. The rules were checked by deliberately violating each one.
- Folder-based layer rules rely on naming discipline. They are cheap but would not catch a class misplaced in the wrong folder.
- `eslint-config-airbnb*` targets the legacy eslintrc format and does not load under ESLint 9 flat config. The Airbnb rules that catch defects (`eqeqeq`, `no-param-reassign`, `no-nested-ternary`, `prefer-const`, …) are carried over explicitly in the root `eslint.config.js`; formatting is Prettier's.

## Versions

Pinned to what the brief asks for where it is specific (Ionic 8, Capacitor 6) and to the newest line that stays free of known runtime advisories where it says "18+": Angular 20.3 on Nx 21, NestJS 11. Angular ≤19.2 carries open XSS advisories, and `npm audit --omit=dev` is a CI gate, so staying on 18/19 would have failed the pipeline on its first run.

## Alternatives considered

- Polyrepo: simpler tooling, but the contract and domain would need publishing and versioning for no benefit at this size.
- Layer rules via `eslint-plugin-boundaries`: more expressive, one more dependency; folder globs cover what we need today.
