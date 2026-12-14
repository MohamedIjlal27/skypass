# 0005. OIDC sign-in, token storage and biometric unlock

Status: accepted

## Context

The app signs users in against Keycloak and needs to keep them signed in without storing credentials where a stolen backup, a debugger on the WebView, or malware could read them (OWASP MASVS-AUTH, MASVS-STORAGE).

## Decision

**Sign-in**: OAuth 2.0 authorisation code with PKCE (S256) in the _system_ browser (Custom Tabs / SFSafariViewController), never an embedded WebView, so the app cannot see the password and the user keeps the IdP's SSO session. A random `state` is checked before the code is used; a `nonce` ties the ID token to this request. The redirect is a private-use scheme (`dev.skypass.app:/callback`, RFC 8252) on native and `/auth/callback` on web. The pending request lives in `sessionStorage`; it holds a single-use verifier, not a token.

**Token handling**

| Token                | Where                                                  | Why                                     |
| -------------------- | ------------------------------------------------------ | --------------------------------------- |
| Access token (5 min) | memory only                                            | short-lived; gone when the process dies |
| Refresh token        | memory, plus the native vault only if the user opts in | the long-lived credential               |
| ID token             | memory (needed for logout hint)                        |                                         |

Nothing is written to `localStorage`, `IndexedDB` or `Preferences`. On web there is no vault, so a reload signs the user out; that is deliberate.

**Biometric vault** (`libs/secure-auth`, ADR 0003): iOS stores a Keychain item with `.biometryCurrentSet` in the Secure Enclave, `ThisDeviceOnly`, no iCloud sync. Android stores AES-GCM ciphertext under an Android Keystore key that requires a strong biometric for every use, invalidated by enrolment changes. When biometrics change the secret is unrecoverable by design and the app falls back to a normal sign-in.

**Session**: the app locks (biometrics on) or signs out (biometrics off) after 15 minutes without interaction or 2 minutes in the background. Elapsed wall-clock time is checked on resume because timers freeze while the WebView is suspended. Logout revokes the refresh token and ends the IdP browser session.

**Compromised devices**: the plugin reports root/jailbreak/instrumentation signals. If any are present biometric storage is refused, an existing vault entry is wiped at startup, and the session stays in memory.

**API**: validates RS256 JWTs against the IdP's JWKS with the algorithm pinned, issuer and audience checked, deny-by-default routes and per-route scopes.

## Trade-offs to be able to defend

- **No refresh-token rotation.** The vault stores one refresh token and Android needs a biometric prompt to _write_ it, so rotating on every refresh would prompt the user each time. The realm uses `offline_access` with a 30-day idle limit, revocation on logout, and a 5-minute access token instead. The hardening path is an RSA-wrapped key (public key encrypts silently, private key needs the biometric) so rotation can be enabled; that belongs with phase 6.
- **ID token signature is not verified** on the client. It arrives directly from the token endpoint over TLS (OIDC Core 3.1.3.7), and iss, aud, nonce and exp are checked. The API verifies every access token's signature.
- **Integrity checks are heuristics.** They raise the cost of casual tampering and drive graceful degradation; they are not a security boundary against a determined attacker on a rooted device.
- **Dev realm credentials** (`amira` / `skypass-dev`, Keycloak `admin` / `admin`) exist only in `docker-compose.yml` and the realm import for local development.

## Verification status

Covered by automated tests: PKCE (RFC vector), state/nonce/code handling, refresh and session-expiry mapping, the store's lock/unlock/timeout/compromised paths, JWT validation including `alg=none` and HS256 key confusion, integrity rules on both platforms. The web sign-in, callback, API call and logout were also exercised end to end in a browser against a mock IdP signing real RS256 tokens. The Keycloak realm import and the on-device biometric prompts (Keychain on iOS, BiometricPrompt on Android) have **not** been run: no Docker or device was available, only compilation and unit tests of the surrounding logic.
