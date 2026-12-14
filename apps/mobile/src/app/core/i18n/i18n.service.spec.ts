import { TestBed } from '@angular/core/testing';
import { I18n, initialLanguage } from './i18n.service';
import { ar } from './messages.ar';
import { en } from './messages.en';

describe('I18n', () => {
  let i18n: I18n;

  beforeEach(() => {
    localStorage.clear();
    i18n = TestBed.inject(I18n);
    i18n.use('en');
  });

  it('interpolates parameters and leaves unknown placeholders visible', () => {
    expect(i18n.t('help.move', { flight: 'AUR 206' })).toBe('Move me to AUR 206');
    expect(i18n.t('help.move')).toBe('Move me to {flight}');
  });

  it('flips document language and direction with the language', () => {
    i18n.use('ar');
    TestBed.tick();
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    i18n.use('en');
    TestBed.tick();
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('remembers the choice', () => {
    i18n.use('ar');
    expect(localStorage.getItem('skypass.lang')).toBe('ar');
  });

  it('uses each language’s plural rules', () => {
    expect(i18n.plural('trips.pending', 1)).toBe('1 change is waiting to sync.');
    expect(i18n.plural('trips.pending', 3)).toBe('3 changes are waiting to sync.');
    i18n.use('ar');
    expect(i18n.plural('trips.pending', 2)).toBe('تغييران بانتظار المزامنة.');
    expect(i18n.plural('trips.pending', 4)).toContain('4');
    expect(i18n.plural('trips.pending', 11)).toBe('11 تغييرًا بانتظار المزامنة.');
  });

  it('formats dates in the active locale', () => {
    const iso = '2027-03-01T14:05:00Z';
    const english = i18n.formatDateTime(iso);
    i18n.use('ar');
    expect(i18n.formatDateTime(iso)).not.toBe(english);
  });

  it('picks the start-up language from storage, then the browser, then English', () => {
    expect(initialLanguage('ar', 'en-US')).toBe('ar');
    expect(initialLanguage(null, 'ar-EG')).toBe('ar');
    expect(initialLanguage(null, 'fr-FR')).toBe('en');
    expect(initialLanguage('xx', 'fr')).toBe('en');
  });
});

describe('catalogues', () => {
  it('give every key a non-empty Arabic translation with the same placeholders', () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(ar[key].trim()).not.toBe('');
      // Plural variants may drop {count} when the word itself carries the number ("one", "two").
      const missing = placeholders(en[key]).filter((p) => !placeholders(ar[key]).includes(p));
      expect(missing.every((p) => p === 'count')).toBe(true);
    }
  });
});
