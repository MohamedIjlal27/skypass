import type { Flight, RecoveryPlan } from '@skypass/domain';
import { RulesAdvisor } from '../application/rules-advisor';
import { AnthropicAdvisor } from './anthropic-advisor';

const flight = {
  number: 'AUR 204',
  origin: { code: 'SHJ', city: 'Sharjah' },
  destination: { code: 'MCT', city: 'Muscat' },
  status: 'cancelled',
} as Flight;
const plan: RecoveryPlan = {
  delayMinutes: 0,
  facts: ['AUR 204 from Sharjah to Muscat is cancelled.'],
  options: [{ kind: 'refund' }],
};

const reply = (text: string, ok = true): typeof fetch =>
  (async () => ({
    ok,
    status: ok ? 200 : 503,
    json: async () => ({ content: [{ type: 'text', text }] }),
  })) as never;

const advisor = (http: typeof fetch) =>
  new AnthropicAdvisor({ apiKey: 'test-key', model: 'm' }, new RulesAdvisor(), http);

describe('AnthropicAdvisor', () => {
  it('uses the model text when it is grounded, and labels it as AI', async () => {
    const result = await advisor(
      reply('Sorry, AUR 204 is cancelled. You can ask for a refund.'),
    ).explain(flight, plan, 'en');
    expect(result).toEqual({
      text: 'Sorry, AUR 204 is cancelled. You can ask for a refund.',
      source: 'ai',
    });
  });

  it('falls back to the rules text when the model invents a flight', async () => {
    const result = await advisor(reply('Please take AUR 999 instead.')).explain(flight, plan, 'en');
    expect(result.source).toBe('rules');
    expect(result.text).toContain('request a refund');
  });

  it('falls back when the service errors or is unreachable', async () => {
    expect((await advisor(reply('x', false)).explain(flight, plan, 'en')).source).toBe('rules');
    const down = (async () => {
      throw new Error('ECONNREFUSED');
    }) as never;
    expect((await advisor(down).explain(flight, plan, 'en')).source).toBe('rules');
  });

  it('sends the facts but none of the traveller’s personal data', async () => {
    const http = jest.fn(reply('AUR 204 is cancelled.'));
    await advisor(http).explain(flight, plan, 'en');
    const [, init] = http.mock.calls[0];
    const body = String(init?.body);
    expect(body).toContain('AUR 204');
    expect(body).not.toMatch(/Haddad|Amira|reference|barcode/i);
    expect((init?.headers as Record<string, string>)['x-api-key']).toBe('test-key');
  });

  it('asks for the traveller’s language', async () => {
    const http = jest.fn(reply('AUR 204 ملغاة.'));
    await advisor(http).explain(flight, plan, 'ar');
    expect(String(http.mock.calls[0][1]?.body)).toContain('Arabic');
  });

  it('does not call the model when there is nothing to explain', async () => {
    const http = jest.fn(reply('anything'));
    await advisor(http).explain(
      { ...flight, status: 'scheduled' },
      { delayMinutes: 0, facts: [], options: [] },
      'en',
    );
    expect(http).not.toHaveBeenCalled();
  });
});
