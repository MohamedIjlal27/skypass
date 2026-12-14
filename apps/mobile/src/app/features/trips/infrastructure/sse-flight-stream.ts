import { inject, Injectable } from '@angular/core';
import { isFlightEvent, type FlightEvent } from '@skypass/domain';
import { AuthStore } from '../../auth/application/auth.store';
import { AUTH_CONFIG } from '../../auth/application/ports';
import { FlightStream } from '../application/ports';
import { SseParser } from './sse-parser';

/**
 * EventSource cannot send an Authorization header, and putting the token in the URL would leak it into
 * logs, so the stream is read with fetch instead.
 */
@Injectable()
export class SseFlightStream extends FlightStream {
  private readonly auth = inject(AuthStore);
  private readonly baseUrl = inject(AUTH_CONFIG).apiBaseUrl;

  async *open(signal: AbortSignal): AsyncGenerator<FlightEvent> {
    const token = await this.auth.getAccessToken();
    if (!token) throw new Error('Not signed in');

    const response = await fetch(`${this.baseUrl}/flights/events`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
      signal,
    });
    if (!response.ok || !response.body) throw new Error(`Stream refused: ${response.status}`);

    const parser = new SseParser();
    const decoder = new TextDecoder();
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        for (const message of parser.push(decoder.decode(value, { stream: true }))) {
          if (message.event !== 'flight-status') continue;
          const data: unknown = JSON.parse(message.data);
          if (isFlightEvent(data)) yield data;
        }
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
}
