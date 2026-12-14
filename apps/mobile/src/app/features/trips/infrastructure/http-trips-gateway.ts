import { inject, Injectable } from '@angular/core';
import type { Booking, PreferencesPatch } from '@skypass/domain';
import { API_CLIENT } from '../../auth/application/ports';
import {
  type PatchResult,
  type RecoveryAdvice,
  TripsGateway,
  Unreachable,
} from '../application/ports';

/** The generated Booking type is the wire shape; the domain type is structurally identical today. */
@Injectable()
export class HttpTripsGateway extends TripsGateway {
  private readonly client = inject(API_CLIENT);

  async fetchAll(): Promise<Booking[]> {
    const { data, response } = await this.call(() => this.client.GET('/bookings'));
    if (!data) throw new Unreachable(`GET /bookings answered ${response.status}`);
    return data;
  }

  async recovery(id: string, language: 'en' | 'ar'): Promise<RecoveryAdvice> {
    const { data, response } = await this.call(() =>
      this.client.GET('/bookings/{bookingId}/recovery', {
        params: { path: { bookingId: id }, query: { lang: language } },
      }),
    );
    if (!data) throw new Unreachable(`GET recovery answered ${response.status}`);
    return data as RecoveryAdvice;
  }

  async rebook(id: string, version: number, flightNumber: string): Promise<PatchResult> {
    const { data, error, response } = await this.call(() =>
      this.client.POST('/bookings/{bookingId}/rebook', {
        params: { path: { bookingId: id }, header: { 'If-Match': version } },
        body: { flightNumber },
      }),
    );
    if (data) return { kind: 'ok', booking: data };
    if (response.status === 409 && error && 'current' in error)
      return { kind: 'conflict', current: error.current };
    if (response.status === 422 || response.status === 404 || response.status === 400)
      return { kind: 'rejected' };
    throw new Unreachable(`POST rebook answered ${response.status}`);
  }

  async patchPreferences(
    id: string,
    version: number,
    patch: PreferencesPatch,
  ): Promise<PatchResult> {
    const { data, error, response } = await this.call(() =>
      this.client.PATCH('/bookings/{bookingId}/preferences', {
        params: { path: { bookingId: id }, header: { 'If-Match': version } },
        body: patch,
      }),
    );
    if (data) return { kind: 'ok', booking: data };
    if (response.status === 409 && error && 'current' in error) {
      return { kind: 'conflict', current: error.current };
    }
    // 401 and 5xx are about the session or the server, not the edit: keep it and try later.
    if (response.status === 400 || response.status === 404 || response.status === 403) {
      return { kind: 'rejected' };
    }
    throw new Unreachable(`PATCH preferences answered ${response.status}`);
  }

  private async call<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      throw new Unreachable(error instanceof Error ? error.message : 'Network error');
    }
  }
}
