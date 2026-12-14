# 6. Offline-first trips and boarding pass

Status: accepted

## Context

A boarding pass is most needed where connectivity is worst: the gate, a tunnel, a basement car park. Trips must open instantly and fully offline, edits made offline must survive and reach the server later, and the data is personal, so it must be encrypted at rest and gone after sign-out.

## Decision

**Local store.** Trips live in an encrypted SQLite (SQLCipher) database via `@capacitor-community/sqlite`. The store holds two tables: the server's bookings as last seen, and a queue of unsent edits. The screens never read a "merged" row: `TripsStore` lays the queued edits over the server's bookings in memory. That keeps server truth and local intent separate, so a sync never has to untangle one from the other.

**Key.** The native `SecureAuth.getDatabaseKey()` creates a random 256-bit key (Keychain `AfterFirstUnlockThisDeviceOnly`; Android Keystore AES-GCM wrapping, no biometric requirement so the app can open at cold start). It is not biometric-gated on purpose: the database must open for a boarding pass at the gate, and the session lock (ADR 0005) already guards the UI. The SQLite plugin keeps its own copy of the passphrase in the Keychain / encrypted preferences to reopen the file; our key seeds it.

**Sync.** `SyncEngine` (framework-free, unit-tested) pushes queued edits in order, then pulls the list. Each edit carries the preferences it started from (`base`). The server uses optimistic concurrency: `PATCH` needs `If-Match: <version>`, and a stale version answers `409` with the current booking. The client then does a per-field three-way merge (`mergePreferences`): an edit applies unless someone else changed that same field to a different value, in which case theirs wins and the user is told. Network and 5xx failures keep the edit and retry with jittered exponential backoff (2 s doubling to 5 min), and sync also runs when connectivity returns and on pull-to-refresh.

**Boarding pass.** The server issues an IATA BCBP string (mandatory section, 60 characters), rendered locally as a QR code in inline SVG (no `innerHTML`). The screen is forced black-on-white whatever the theme, and brightness is raised while it is open and restored after.

**Sign-out** wipes the database and the queue.

## Alternatives considered

- **Last-write-wins.** Simpler, but silently discards another device's change.
- **Server-side field merge.** Would remove the `409` round trip, but hides the conflict from the user and makes the API's behaviour depend on client history.
- **CRDTs.** Correct but far more machinery than two preferences justify.
- **Ionic Storage / IndexedDB.** Not encrypted, and WebView storage can be evicted by the OS.
- **Biometric-gated database key.** Stronger against a stolen unlocked device, but the pass could not open without a prompt at the gate.

## Consequences

- The browser build keeps trips in memory only, so it is for development, not for use.
- Only preferences are editable offline. Anything with side effects (seat changes, cancellations) needs the server and is deliberately not queued.
- The in-memory API repository is a stand-in; the Postgres repository must keep `replace()` a compare-and-set.
- BCBP here has no security section (signature), which real issuers add.
- Unverified on a device: SQLCipher open/reopen, the Keystore wrap, brightness.
