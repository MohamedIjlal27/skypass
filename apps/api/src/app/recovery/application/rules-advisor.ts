import { Injectable } from '@nestjs/common';
import type { Flight, RecoveryOption, RecoveryPlan } from '@skypass/domain';
import { type Explanation, RecoveryAdvisor } from './advisor';

const describe = (option: RecoveryOption): string => {
  switch (option.kind) {
    case 'rebook':
      return `move to ${option.flight.number}`;
    case 'refund':
      return 'request a refund';
    case 'meal-voucher':
      return 'claim a meal voucher';
    case 'hotel':
      return 'ask for a hotel';
  }
};

const list = (items: string[]): string =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;

/** The always-available explanation: plain templates over the plan, no external calls. */
@Injectable()
export class RulesAdvisor extends RecoveryAdvisor {
  async explain(_flight: Flight, plan: RecoveryPlan): Promise<Explanation> {
    if (plan.facts.length === 0)
      return { text: 'Your flight is operating as planned.', source: 'rules' };
    const actions = plan.options.length > 0 ? ` You can ${list(plan.options.map(describe))}.` : '';
    return { text: `${plan.facts.join(' ')}${actions}`, source: 'rules' };
  }
}
