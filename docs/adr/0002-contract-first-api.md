# 0002. OpenAPI is the source of truth for the API contract

Status: accepted

## Context

DTOs written by hand on both sides drift. The mobile client and the API must agree on wire types, and the security scanner needs a machine-readable description of the API.

## Decision

`libs/data-access/openapi/skypass.yaml` is authoritative. `openapi-typescript` generates `schema.ts` from it and `openapi-fetch` provides a typed client over those types; nothing in `generated/` is edited by hand. The API types its controller return values with the generated `components['schemas']` types (type-only imports, so no runtime coupling).

CI regenerates the file and fails on any diff, so the spec and the committed types cannot diverge. OWASP ZAP consumes the same spec for DAST.

## Consequences

- Changing an endpoint starts in the YAML. A breaking change is visible in the PR diff of the generated file.
- Nest does not generate controllers from the spec, so request validation is still written in Nest. Phase 6 adds contract tests that check API responses against the spec.
- The generated types live in `libs/data-access`, tagged `scope:shared`, because both apps consume them.

## Alternatives considered

- Code-first with `@nestjs/swagger`: less duplication on the server, but the spec becomes a by-product and the client can only be generated after the API compiles.
- Hand-written shared DTO library: rejected; it is exactly the drift this ADR exists to prevent.
