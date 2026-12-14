import type { Flight, RecoveryPlan } from '@skypass/domain';

export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Explanation {
  text: string;
  /** 'ai' only when a language model wrote it and it passed the grounding check. */
  source: 'rules' | 'ai';
}

export abstract class RecoveryAdvisor {
  abstract explain(flight: Flight, plan: RecoveryPlan, language: Language): Promise<Explanation>;
}
