import type { FlightEvent } from '@skypass/domain';
import { backoffDelay } from '@skypass/shared-utils';
import type { FlightStream } from './ports';

export interface LiveStatusOptions {
  stream: FlightStream;
  signal: AbortSignal;
  onEvent: (event: FlightEvent) => void;
  /** Runs after each (re)connection. Events are not replayed, so this is where the client catches up. */
  onConnected: () => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

const BACKOFF = { baseMs: 1_000, capMs: 60_000 };

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

/**
 * Keeps one live connection open until `signal` aborts, reconnecting with jittered backoff.
 * The failure count resets once a connection has actually delivered something, so a flapping
 * connection that never works keeps backing off, but a healthy one reconnects quickly.
 */
export async function runLiveStatus(options: LiveStatusOptions): Promise<void> {
  const { stream, signal, onEvent, onConnected, random } = options;
  const sleep = options.sleep ?? ((ms: number) => pause(ms, signal));
  let failures = 0;

  while (!signal.aborted) {
    try {
      onConnected();
      for await (const event of stream.open(signal)) {
        failures = 0;
        onEvent(event);
      }
    } catch {
      // Dropped or refused; handled the same way as a clean end below.
    }
    if (signal.aborted) return;
    failures += 1;
    await sleep(backoffDelay(failures, BACKOFF, random));
  }
}
