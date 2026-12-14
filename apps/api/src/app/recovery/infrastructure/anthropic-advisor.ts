import { Logger } from '@nestjs/common';
import { type Flight, type RecoveryPlan } from '@skypass/domain';
import { type Explanation, type Language, RecoveryAdvisor } from '../application/advisor';
import { isGrounded } from '../application/grounding';

const ENDPOINT = 'https://api.anthropic.com/v1/messages';
const TIMEOUT_MS = 6_000;

const SYSTEM = [
  'You write short, calm status messages for airline passengers whose flight is disrupted.',
  'Use only the facts and options in the JSON you are given. Never invent flights, times, amounts, policies or promises.',
  'Do not mention anything that is not in the JSON. Plain text, at most 70 words, no greeting, no markdown.',
  'Write in the language named by the "language" field; keep flight numbers exactly as given.',
].join(' ');

export interface AnthropicConfig {
  apiKey: string;
  model: string;
}

/**
 * Optional. Only the facts and option kinds leave the server: no name, booking reference or contact details.
 * Any failure, timeout or ungrounded answer falls back to the rules text, so the assistant never depends on it.
 */
export class AnthropicAdvisor extends RecoveryAdvisor {
  private readonly log = new Logger(AnthropicAdvisor.name);

  constructor(
    private readonly config: AnthropicConfig,
    private readonly fallback: RecoveryAdvisor,
    private readonly http: typeof fetch = fetch,
  ) {
    super();
  }

  async explain(flight: Flight, plan: RecoveryPlan, language: Language): Promise<Explanation> {
    if (plan.facts.length === 0) return this.fallback.explain(flight, plan, language);
    try {
      const text = await this.ask(flight, plan, language);
      if (text && isGrounded(text, flight.number, plan)) return { text, source: 'ai' };
      this.log.warn('Model answer failed the grounding check; using the rules text');
    } catch (error) {
      this.log.warn(
        `Model unavailable (${error instanceof Error ? error.message : 'unknown'}); using the rules text`,
      );
    }
    return this.fallback.explain(flight, plan, language);
  }

  private async ask(
    flight: Flight,
    plan: RecoveryPlan,
    language: Language,
  ): Promise<string | undefined> {
    const facts = {
      flight: flight.number,
      route: `${flight.origin.city} to ${flight.destination.city}`,
      status: flight.status,
      delayMinutes: plan.delayMinutes,
      language: language === 'ar' ? 'Arabic' : 'English',
      facts: plan.facts,
      options: plan.options.map((o) =>
        o.kind === 'rebook' ? { kind: o.kind, flight: o.flight.number } : { kind: o.kind },
      ),
    };
    const response = await this.http(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: 200,
        system: SYSTEM,
        messages: [{ role: 'user', content: JSON.stringify(facts) }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as { content?: { type: string; text?: string }[] };
    return body.content?.find((block) => block.type === 'text')?.text?.trim();
  }
}
