import { TestBed } from '@angular/core/testing';
import { AUTH_CONFIG } from '../../features/auth/application/ports';
import { Analytics } from './analytics.service';

describe('Analytics', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    localStorage.clear();
    fetchMock = jest.fn(async () => ({ ok: true }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    TestBed.configureTestingModule({
      providers: [{ provide: AUTH_CONFIG, useValue: { apiBaseUrl: 'http://api/api' } }],
    });
  });

  it('records and sends nothing until consent is granted', async () => {
    const analytics = TestBed.inject(Analytics);
    analytics.track('app_opened');
    await analytics.flush();
    expect(analytics.consent()).toBe('unset');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('skypass.analytics.install')).toBeNull();
  });

  it('sends only the allow-listed fields once consent is granted', async () => {
    const analytics = TestBed.inject(Analytics);
    analytics.setConsent(true);
    analytics.track('trip_opened');
    await analytics.flush();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api/api/analytics/events');
    const [event] = JSON.parse(init.body).events;
    expect(Object.keys(event).sort()).toEqual(['at', 'installId', 'language', 'name', 'platform']);
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('revoking consent drops the queue and the install id', async () => {
    const analytics = TestBed.inject(Analytics);
    analytics.setConsent(true);
    analytics.track('app_opened');
    const firstId = localStorage.getItem('skypass.analytics.install');
    analytics.setConsent(false);
    await analytics.flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('skypass.analytics.install')).toBeNull();
    analytics.setConsent(true);
    analytics.track('app_opened');
    expect(localStorage.getItem('skypass.analytics.install')).not.toBe(firstId);
  });

  it('swallows network failures', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const analytics = TestBed.inject(Analytics);
    analytics.setConsent(true);
    analytics.track('app_opened');
    await expect(analytics.flush()).resolves.toBeUndefined();
  });
});
