# Security checklist (OWASP MASVS v2)

Status key: **Done** = implemented and covered by an automated test; **Done (untested here)** = implemented, but
it needs a real device or service this repo's CI does not have; **Gap** = knowingly not done.

## MASVS-STORAGE

| Control                                | Status               | Evidence                                                                                                                                                                                                                                                                  |
| -------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trips cache encrypted at rest          | Done (untested here) | SQLCipher via `@capacitor-community/sqlite`; key from `SecureAuth.getDatabaseKey()` (iOS Keychain `AfterFirstUnlockThisDeviceOnly`, Android Keystore AES-GCM wrapper). Key store logic has XCTest and JUnit tests; the encrypted database itself has not run on a device. |
| Tokens never in web storage            | Done                 | ADR 0005; access token in memory, refresh token in native secure storage.                                                                                                                                                                                                 |
| Wipe on sign-out                       | Done                 | `SyncEngine`/`TripStore.wipe()`, `sql-trip-store` spec.                                                                                                                                                                                                                   |
| No sensitive data in logs              | Done                 | API logs ids only; Sentry events scrubbed (`telemetry.spec.ts`); analytics allow-list (`analytics.dto`).                                                                                                                                                                  |
| Screen capture / app-switcher snapshot | Done (untested here) | Android `FLAG_SECURE` in release builds (`MainActivity.java`); iOS opaque cover on `applicationWillResignActive`. Not exercised on a device.                                                                                                                              |

## MASVS-CRYPTO

| Control                           | Status               | Evidence                                               |
| --------------------------------- | -------------------- | ------------------------------------------------------ |
| No custom cryptography            | Done                 | Platform Keychain/Keystore, SQLCipher, WebCrypto PKCE. |
| Keys non-exportable, device-bound | Done (untested here) | Keychain `ThisDeviceOnly`; Keystore-wrapped key.       |

## MASVS-AUTH

| Control                                                    | Status               | Evidence                                                                                                |
| ---------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------- |
| OIDC authorization code + PKCE via system browser          | Done                 | `http-oidc-client.spec.ts`; ADR 0005.                                                                   |
| Biometric unlock gated on enrolment, invalidated on change | Done (untested here) | Native `SecureAuth` plugin; JVM/XCTest unit tests for the logic.                                        |
| Server validates every token, scopes enforced              | Done                 | API auth guard specs; `trips:read/write`, `ops:write`.                                                  |
| Idle time-out and re-auth                                  | Done                 | `AuthStore` activity tracking spec.                                                                     |
| Refresh-token rotation                                     | **Gap**              | Not enabled in the realm; ADR 0005 records the trade-off. Enable "revoke refresh token" for production. |
| Keycloak realm import                                      | **Gap**              | `infra/keycloak/skypass-realm.json` was never imported (no Docker in the build environment).            |

## MASVS-NETWORK

| Control                                    | Status  | Evidence                                                                                                                                                                     |
| ------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TLS only outside local development         | Done    | Production environment file uses https; cleartext allowed only for the dev host.                                                                                             |
| Strict CORS allow-list                     | Done    | `configure-app.spec.ts`.                                                                                                                                                     |
| Security headers, CSP `default-src 'none'` | Done    | `configure-app.spec.ts`.                                                                                                                                                     |
| Body size limit, rate limiting             | Done    | 10 kB JSON limit (413 test); `@nestjs/throttler` 120/min, analytics 20/min.                                                                                                  |
| Certificate pinning                        | **Gap** | Deliberately not done: it needs the production certificate's key hash, which does not exist yet, and a wrong pin bricks the app. Add with a backup pin once a domain exists. |

## MASVS-PLATFORM

| Control                                                | Status | Evidence                                                                                        |
| ------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------- |
| Minimal exported components, no unvalidated deep links | Done   | Only the OIDC redirect scheme is registered; state/nonce verified (`http-oidc-client.spec.ts`). |
| No `innerHTML` with data                               | Done   | QR is rendered as an SVG built from numbers (`qr-code.component.spec.ts`).                      |

## MASVS-CODE

| Control                          | Status               | Evidence                                                                                                                  |
| -------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Dependency audit in CI           | Done                 | `npm audit --omit=dev` (0 vulnerabilities at last run); CodeQL workflow.                                                  |
| Input validation at the boundary | Done                 | `ValidationPipe` with whitelist + `forbidNonWhitelisted`; DTO specs.                                                      |
| Rooted / jailbroken detection    | Done (untested here) | `SecureAuth` compromise check disables biometrics and keeps the session in memory. Detection is heuristic and bypassable. |

## MASVS-RESILIENCE

| Control                              | Status  | Evidence                                                                         |
| ------------------------------------ | ------- | -------------------------------------------------------------------------------- |
| Obfuscation, anti-tamper, anti-debug | **Gap** | Out of scope for a companion app handling no payment data; R8 minification only. |

## MASVS-PRIVACY

| Control                                | Status  | Evidence                                                                                                                                             |
| -------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Analytics off until opt-in, revocable  | Done    | `analytics.service.spec.ts`.                                                                                                                         |
| Data minimisation by construction      | Done    | Typed event allow-list on client and server; extra properties rejected (`analytics.controller.spec.ts`).                                             |
| Self-hosted sink, no third-party SDK   | Done    | `POST /analytics/events`.                                                                                                                            |
| AI assistant receives no personal data | Done    | `anthropic-advisor.spec.ts` (facts only; opt-in via `ANTHROPIC_API_KEY`).                                                                            |
| Mobile crash reporting                 | **Gap** | API reports to Sentry when `SENTRY_DSN` is set; no mobile Sentry SDK is wired, because it would need its own consent flow and a DSN to test against. |
