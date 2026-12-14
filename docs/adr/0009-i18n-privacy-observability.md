# 9. Localisation, privacy and observability

Status: accepted

## Decisions

**Runtime i18n with typed catalogues, not Angular's build-time i18n.** Arabic must flip direction live from a toggle
and the app ships once, so a signal-based `I18n` service reads `en`/`ar` catalogues. The Arabic catalogue is typed
`Record<MessageKey, string>`, so a missing key is a compile error. Plurals use `Intl.PluralRules` (Arabic has six
categories). The server-written recovery explanation takes `?lang=` and the AI prompt names the language, because
text produced elsewhere cannot be translated by the client.

**RTL by logical CSS properties.** Layout uses `margin-inline`, `padding-block` and so on; only direction-carrying
glyphs (route arrows) are mirrored explicitly.

**Analytics are opt-in and structurally anonymous.** Events are a closed list with fixed fields, validated
identically in the client types and the API DTO. The sink is our own endpoint, so no third party sees traffic. The
install id is random and discarded on opt-out.

**Observability is env-gated.** OpenTelemetry (OTLP) and Sentry start only when configured; Sentry events are
scrubbed of headers, bodies, query strings and users before leaving the process.

## Consequences

- No third-party analytics dashboard; counts live in our logs until a store is added.
- Certificate pinning and mobile Sentry are not done; see `docs/security-checklist.md`.
