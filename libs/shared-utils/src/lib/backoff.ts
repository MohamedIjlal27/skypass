export interface BackoffPolicy {
  baseMs: number;
  capMs: number;
}

/**
 * Exponential backoff with "equal jitter": half the delay is fixed, half is random, so retries from
 * many devices spread out without any of them retrying instantly. `attempt` counts failures so far (1 = first).
 */
export function backoffDelay(
  attempt: number,
  { baseMs, capMs }: BackoffPolicy,
  random: () => number = Math.random,
): number {
  const ceiling = Math.min(capMs, baseMs * 2 ** Math.max(0, attempt - 1));
  return Math.floor(ceiling / 2 + random() * (ceiling / 2));
}
