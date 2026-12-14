import { Injectable } from '@nestjs/common';
import { type Flight, type RecoveryOption, type RecoveryPlan, isDisrupted } from '@skypass/domain';
import { type Explanation, type Language, RecoveryAdvisor } from './advisor';

interface Phrases {
  fine: string;
  cancelled: (f: Flight) => string;
  delayed: (f: Flight, minutes: number) => string;
  short: string;
  noAlternative: string;
  you: (actions: string) => string;
  or: string;
  separator: string;
  rebook: (flight: string) => string;
  refund: string;
  meal: string;
  hotel: string;
}

const route = (f: Flight, between: string) => `${f.number} ${between}`;

const PHRASES: Record<Language, Phrases> = {
  en: {
    fine: 'Your flight is operating as planned.',
    cancelled: (f) => `${route(f, `from ${f.origin.city} to ${f.destination.city}`)} is cancelled.`,
    delayed: (f, m) =>
      `${route(f, `from ${f.origin.city} to ${f.destination.city}`)} is delayed by ${m} minutes.`,
    short: 'The delay is short; no action is needed yet.',
    noAlternative: 'No other flight on this route departs soon.',
    you: (actions) => `You can ${actions}.`,
    or: 'or',
    separator: ', ',
    rebook: (n) => `move to ${n}`,
    refund: 'request a refund',
    meal: 'claim a meal voucher',
    hotel: 'ask for a hotel',
  },
  ar: {
    fine: 'رحلتك تعمل وفق الجدول.',
    cancelled: (f) => `${route(f, `من ${f.origin.city} إلى ${f.destination.city}`)} ملغاة.`,
    delayed: (f, m) =>
      `${route(f, `من ${f.origin.city} إلى ${f.destination.city}`)} متأخرة ${m} دقيقة.`,
    short: 'التأخير قصير؛ لا حاجة إلى أي إجراء الآن.',
    noAlternative: 'لا توجد رحلة أخرى على هذا المسار تغادر قريبًا.',
    you: (actions) => `يمكنك ${actions}.`,
    or: 'أو',
    separator: '، ',
    rebook: (n) => `الانتقال إلى ${n}`,
    refund: 'طلب استرداد',
    meal: 'الحصول على قسيمة وجبة',
    hotel: 'طلب فندق',
  },
};

const action = (p: Phrases, option: RecoveryOption): string => {
  switch (option.kind) {
    case 'rebook':
      return p.rebook(option.flight.number);
    case 'refund':
      return p.refund;
    case 'meal-voucher':
      return p.meal;
    case 'hotel':
      return p.hotel;
  }
};

/** The always-available explanation: plain templates over the plan, no external calls. */
@Injectable()
export class RulesAdvisor extends RecoveryAdvisor {
  async explain(flight: Flight, plan: RecoveryPlan, language: Language): Promise<Explanation> {
    const p = PHRASES[language];
    if (!isDisrupted(flight.status)) return { text: p.fine, source: 'rules' };

    const sentences = [
      flight.status === 'cancelled' ? p.cancelled(flight) : p.delayed(flight, plan.delayMinutes),
    ];
    if (plan.options.length === 0 && flight.status === 'delayed') sentences.push(p.short);
    if (flight.status === 'cancelled' && !plan.options.some((o) => o.kind === 'rebook'))
      sentences.push(p.noAlternative);

    const actions = plan.options.map((o) => action(p, o));
    if (actions.length > 0) {
      const joined =
        actions.length === 1
          ? actions[0]
          : `${actions.slice(0, -1).join(p.separator)} ${p.or} ${actions[actions.length - 1]}`;
      sentences.push(p.you(joined));
    }
    return { text: sentences.join(' '), source: 'rules' };
  }
}
