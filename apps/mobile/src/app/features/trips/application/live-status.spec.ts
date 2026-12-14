import type { FlightEvent } from '@skypass/domain';
import { runLiveStatus } from './live-status';
import { FlightStream } from './ports';

const event = (revision: number): FlightEvent => ({
  flightNumber: 'AUR 204',
  revision,
  at: '2027-03-01T10:00:00Z',
  status: 'delayed',
  departsAt: '2027-03-01T14:50:00Z',
  arrivesAt: '2027-03-01T16:20:00Z',
});

type Script = (signal: AbortSignal) => AsyncIterable<FlightEvent>;

class ScriptedStream extends FlightStream {
  opens = 0;
  constructor(private readonly scripts: Script[]) {
    super();
  }
  open(signal: AbortSignal) {
    const script = this.scripts[this.opens] ?? this.scripts[this.scripts.length - 1];
    this.opens += 1;
    return script(signal);
  }
}

async function* emit(...revisions: number[]) {
  for (const r of revisions) yield event(r);
}

// eslint-disable-next-line require-yield
async function* refuse(): AsyncGenerator<FlightEvent> {
  throw new Error('503');
}

describe('runLiveStatus', () => {
  it('delivers events and reconnects after the stream ends, catching up each time', async () => {
    const controller = new AbortController();
    const received: number[] = [];
    const connected = jest.fn();
    const stream = new ScriptedStream([() => emit(1, 2), () => emit(3)]);
    const sleeps: number[] = [];

    await runLiveStatus({
      stream,
      signal: controller.signal,
      onEvent: (e) => {
        received.push(e.revision);
        if (e.revision === 3) controller.abort();
      },
      onConnected: connected,
      sleep: async (ms) => void sleeps.push(ms),
      random: () => 0,
    });

    expect(received).toEqual([1, 2, 3]);
    expect(connected).toHaveBeenCalledTimes(2);
    expect(sleeps).toHaveLength(1);
  });

  it('backs off further after each consecutive failure, and resets after a success', async () => {
    const controller = new AbortController();
    const sleeps: number[] = [];
    const stream = new ScriptedStream([refuse, refuse, refuse, () => emit(1), refuse]);

    await runLiveStatus({
      stream,
      signal: controller.signal,
      onEvent: () => undefined,
      onConnected: () => undefined,
      sleep: async (ms) => {
        sleeps.push(ms);
        if (sleeps.length === 5) controller.abort();
      },
      random: () => 0,
    });

    // 0.5s, 1s, 2s while failing; a delivered event resets the count, so it starts low again (0.5s, then 1s).
    expect(sleeps).toEqual([500, 1_000, 2_000, 500, 1_000]);
  });

  it('stops promptly when aborted while waiting to reconnect', async () => {
    const controller = new AbortController();
    const done = runLiveStatus({
      stream: new ScriptedStream([refuse]),
      signal: controller.signal,
      onEvent: () => undefined,
      onConnected: () => undefined,
    });
    controller.abort();
    await expect(done).resolves.toBeUndefined();
  });
});
