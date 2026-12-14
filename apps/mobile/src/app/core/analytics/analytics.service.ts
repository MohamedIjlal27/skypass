import { Injectable, inject, signal } from '@angular/core';
import { AUTH_CONFIG } from '../../features/auth/application/ports';
import { I18n } from '../i18n/i18n.service';

/** Mirrors the API allow-list: there is no way to attach free-form data to an event. */
export type AnalyticsEventName =
  | 'app_opened'
  | 'sign_in_succeeded'
  | 'trip_opened'
  | 'boarding_pass_opened'
  | 'offline_edit_queued'
  | 'recovery_requested'
  | 'rebook_completed'
  | 'language_changed';

export type Consent = 'unset' | 'granted' | 'denied';

const CONSENT_KEY = 'skypass.analytics.consent';
const INSTALL_KEY = 'skypass.analytics.install';
const BATCH_SIZE = 20;

export const platform = (): 'ios' | 'android' | 'web' => {
  const native = (
    globalThis as { Capacitor?: { getPlatform?: () => string } }
  ).Capacitor?.getPlatform?.();
  return native === 'ios' || native === 'android' ? native : 'web';
};

/**
 * Consent comes first: while it is not 'granted' nothing is queued, stored or sent. Revoking consent deletes
 * the queue and the install id, so a later opt-in starts from a fresh identity.
 */
@Injectable({ providedIn: 'root' })
export class Analytics {
  private readonly config = inject(AUTH_CONFIG);
  private readonly i18n = inject(I18n);
  private queue: Record<string, unknown>[] = [];

  private readonly state = signal<Consent>(readConsent());
  readonly consent = this.state.asReadonly();

  setConsent(granted: boolean): void {
    this.state.set(granted ? 'granted' : 'denied');
    localStorage.setItem(CONSENT_KEY, granted ? 'granted' : 'denied');
    if (!granted) {
      this.queue = [];
      localStorage.removeItem(INSTALL_KEY);
    }
  }

  track(name: AnalyticsEventName): void {
    if (this.state() !== 'granted') return;
    this.queue.push({
      name,
      installId: installId(),
      at: new Date().toISOString(),
      language: this.i18n.language(),
      platform: platform(),
    });
    if (this.queue.length >= BATCH_SIZE) void this.flush();
  }

  /** Fire-and-forget by design: analytics must never surface an error to the traveller. */
  async flush(): Promise<void> {
    if (this.state() !== 'granted' || this.queue.length === 0) return;
    const events = this.queue.splice(0, BATCH_SIZE);
    try {
      const res = await fetch(`${this.config.apiBaseUrl}/analytics/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
        keepalive: true,
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      // Dropped, not retried: losing a few counts beats a retry loop on a bad connection.
    }
  }
}

function readConsent(): Consent {
  const stored = localStorage.getItem(CONSENT_KEY);
  return stored === 'granted' || stored === 'denied' ? stored : 'unset';
}

function installId(): string {
  let id = localStorage.getItem(INSTALL_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(INSTALL_KEY, id);
  }
  return id;
}
