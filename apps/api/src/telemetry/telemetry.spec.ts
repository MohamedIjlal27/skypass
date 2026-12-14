import type { ErrorEvent } from '@sentry/node';
import { scrubEvent, startTelemetry } from './telemetry';

describe('scrubEvent', () => {
  it('removes credentials, bodies, query strings and the user', () => {
    const event = {
      request: {
        url: 'http://api/bookings',
        headers: {
          Authorization: 'Bearer secret',
          'If-Match': '2',
          Accept: 'application/json',
          Cookie: 'a=b',
        },
        data: { meal: 'halal' },
        cookies: { a: 'b' },
        query_string: 'lang=ar',
      },
      user: { id: 'u1', ip_address: '1.2.3.4' },
    } as unknown as ErrorEvent;

    const scrubbed = scrubEvent(event);

    expect(scrubbed.request?.headers).toEqual({ Accept: 'application/json' });
    expect(scrubbed.request).not.toHaveProperty('data');
    expect(scrubbed.request).not.toHaveProperty('query_string');
    expect(scrubbed.user).toBeUndefined();
  });

  it('leaves events without a request alone', () => {
    expect(scrubEvent({ message: 'boom' } as ErrorEvent)).toEqual({ message: 'boom' });
  });
});

describe('startTelemetry', () => {
  it('does nothing when nothing is configured', async () => {
    await expect(startTelemetry({})()).resolves.toBeUndefined();
  });
});
