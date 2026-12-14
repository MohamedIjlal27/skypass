import { computed, effect, Injectable, signal } from '@angular/core';
import { ar } from './messages.ar';
import { en, type MessageKey } from './messages.en';

export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

const CATALOGUES: Record<Language, Record<MessageKey, string>> = { en, ar };
const LOCALES: Record<Language, string> = { en: 'en-GB', ar: 'ar-AE' };
const STORAGE_KEY = 'skypass.lang';

export type Params = Record<string, string | number>;

export function initialLanguage(stored: string | null, browser: string): Language {
  const pick = (value: string) => LANGUAGES.find((lang) => value.toLowerCase().startsWith(lang));
  return (stored && pick(stored)) || pick(browser) || 'en';
}

/** Runtime language switching without a rebuild per language, which a hybrid app that must flip RTL live needs. */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly current = signal<Language>(
    initialLanguage(safeStorage()?.getItem(STORAGE_KEY) ?? null, navigator.language),
  );

  readonly language = this.current.asReadonly();
  readonly dir = computed(() => (this.current() === 'ar' ? 'rtl' : 'ltr'));
  readonly locale = computed(() => LOCALES[this.current()]);
  private readonly plurals = computed(() => new Intl.PluralRules(this.locale()));
  private readonly dateTime = computed(
    () =>
      new Intl.DateTimeFormat(this.locale(), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
  );
  private readonly timeOnly = computed(
    () => new Intl.DateTimeFormat(this.locale(), { hour: '2-digit', minute: '2-digit' }),
  );

  constructor() {
    effect(() => {
      const root = document.documentElement;
      root.lang = this.current();
      root.dir = this.dir();
    });
  }

  /** Arrow property so templates can call `t(...)` directly; reading the signal makes them re-render on switch. */
  readonly t = (key: MessageKey, params?: Params): string => {
    const text = CATALOGUES[this.current()][key];
    return params
      ? text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
      : text;
  };

  /** Picks `<base>.<category>` for the count in the active language (Arabic has six categories). */
  readonly plural = (base: string, count: number, params?: Params): string => {
    const category = this.plurals().select(count);
    const key = `${base}.${category}` as MessageKey;
    return this.t(key in en ? key : (`${base}.other` as MessageKey), { count, ...params });
  };

  readonly formatDateTime = (iso: string): string => this.dateTime().format(new Date(iso));
  readonly formatTime = (iso: string): string => this.timeOnly().format(new Date(iso));

  use(language: Language): void {
    this.current.set(language);
    safeStorage()?.setItem(STORAGE_KEY, language);
  }

  toggle(): void {
    this.use(this.current() === 'en' ? 'ar' : 'en');
  }
}

function safeStorage(): Storage | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}
