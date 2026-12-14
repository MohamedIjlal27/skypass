# 7. Live flight status

Status: accepted

## Context

A delay or gate change is only useful if the traveller sees it while it is still actionable. The app must show changes within seconds when it is open, survive flaky connections, never show an older state over a newer one, and keep working when Redis (or the network) is down.

## Decision

**Flow.** Operations call `POST /ops/flights/{number}/status` (scope `ops:write`). The change goes onto a BullMQ queue; one worker (concurrency 1) applies it: it bumps the flight's `revision`, saves, and publishes a full **snapshot** event on a Redis pub/sub channel. Every API instance subscribes and streams matching events to its connected travellers over **Server-Sent Events** (`GET /flights/events`).

**Why snapshots with a revision, not deltas.** Duplicates, reordering and replays are harmless: the client keeps whichever snapshot has the higher revision (`applyFlightEvent`, tested for order independence). A missed event is repaired by the next one, with no ordering or exactly-once machinery.

**Why SSE, not WebSocket.** Traffic is one-way, SSE passes through proxies as plain HTTP, reuses the existing bearer auth, and the client needs about 40 lines. WebSocket would add a second protocol and handshake auth for no gain. The cost: `EventSource` cannot send an `Authorization` header (and tokens in URLs leak into logs), so the client reads the stream with `fetch` and a small incremental parser.

**Reconnection.** Events are not replayed. Every (re)connection triggers a normal sync, so catching up is the same code path as pull-to-refresh. Reconnects use jittered exponential backoff (1 s to 60 s); the failure count resets only after an event is delivered, so a connection that accepts but never delivers keeps backing off. The server sends a 25 s heartbeat so dead connections surface.

**Resilience.** Without `REDIS_URL` the API uses an in-process bus and an in-order promise chain: the same behaviour on one node, which is how tests and local development run. With Redis, BullMQ retries a failed change (5 attempts, exponential backoff) and a restart does not lose queued work.

**Per-traveller filtering** happens on the server: a stream only carries flights the caller holds a booking on. The flight set is read at connect time.

## Alternatives considered

- **Polling.** Simplest, but trades latency against battery and server load.
- **Push notifications only.** Needed for the background case, but requires APNs/FCM accounts (external, possibly paid); they would sit behind the same bus as a second subscriber. Not built here.
- **Kafka / a database change feed.** Real options at larger scale; Redis is already needed for the queue.
- **Last-Event-ID replay.** Needs a per-flight event log; snapshots make it unnecessary.

## Consequences

- Revisions are assigned by read-increment-write, which is safe only because the queue serialises changes. A multi-writer design needs a database sequence.
- Live updates reach only a foregrounded app; background delivery is a separate push story.
- Redis pub/sub is at-most-once, so a node that is down misses events until its clients reconnect and sync.
- The Redis adapter is tested against `ioredis-mock`, and BullMQ against nothing real: neither has run against a real Redis here (no Docker available).
