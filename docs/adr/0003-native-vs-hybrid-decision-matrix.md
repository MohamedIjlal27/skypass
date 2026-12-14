# 0003. Native plugin vs WebView code: decision matrix

Status: accepted

## Context

SkyPass is an Ionic/Angular app running in the platform WebView through Capacitor. Most features belong in the WebView; a few must not. We need a repeatable rule so the choice is made on criteria, not habit.

## Decision

Default to WebView (Angular). Write a native Capacitor plugin (Swift / Kotlin) when a feature trips one of the **hard triggers**; otherwise score it against the matrix.

**Hard triggers (any one means native)**

- The secret or key must be hardware-backed or non-extractable (Keychain / Secure Enclave, Android Keystore).
- The platform API has no maintained web or Capacitor equivalent (BiometricPrompt, jailbreak/root signals, certificate pinning).
- The code must run when the WebView is not alive (background, push handling).

**Scored criteria for everything else**

| Criterion   | Favours WebView                                     | Favours native plugin                                                                               |
| ----------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Performance | UI, lists, forms, QR rendering                      | Sustained CPU/GPU work, large binary processing, frame-critical animation                           |
| Device APIs | Covered by an official Capacitor plugin             | Not exposed, or exposed too coarsely (needs per-OS options)                                         |
| Security    | Data is not secret; the web sandbox + CSP is enough | Secrets, integrity signals, anything an attacker with a debugger on the WebView could read or spoof |
| Team skills | Whole team can own it                               | Needs Swift/Kotlin ownership; only worth it if that ownership exists                                |
| Cost        | One implementation, one test suite, OTA-friendly    | Two implementations, two test suites, store release for every change                                |
| Portability | Same code ships to the PWA/Vercel demo              | Web needs a fallback implementation                                                                 |

**Applied to SkyPass**

| Feature                                    | Where                       | Why                                                                                 |
| ------------------------------------------ | --------------------------- | ----------------------------------------------------------------------------------- |
| Trip list, boarding pass, QR code, chat UI | WebView                     | No trigger; shared with the PWA; offline via SQLite plugin                          |
| Biometric unlock + refresh-token storage   | Native plugin               | Hard triggers 1 and 2: the token lives in Keychain/Keystore behind a biometric gate |
| Jailbreak/root/emulator detection          | Native plugin (same plugin) | Hard trigger 2; the WebView cannot be trusted to report on its own host             |
| Certificate pinning                        | Native                      | Hard trigger 2; must sit below the WebView's networking                             |
| Screen brightness boost                    | Official Capacitor plugin   | Covered; no custom code                                                             |
| Analytics, i18n, state                     | WebView                     | No device dependency                                                                |

## Consequences

- Native surface stays small (one plugin, two implementations), which keeps the Swift/Kotlin test burden proportionate.
- Every native capability needs a web fallback or an explicit "unavailable" state so the PWA demo still works.
- The matrix is revisited when a feature is proposed; a new native plugin needs an ADR that cites which trigger or criteria it meets.

## Alternatives considered

- Fully native (SwiftUI/Compose): best platform fit, double the UI cost, no PWA demo.
- Pure WebView with community plugins only: fastest, but secure storage plugins that fall back to WebView storage would fail MASVS-STORAGE.
