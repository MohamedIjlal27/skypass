declare const browser: {
  switchContext(name: string): Promise<void>;
  getContexts(): Promise<string[]>;
  getTitle(): Promise<string>;
};
declare function describe(name: string, fn: () => void): void;
declare function it(name: string, fn: () => Promise<void>): void;
declare function expect(value: unknown): { toBe(expected: unknown): void };

describe('SkyPass on a device', () => {
  it('launches into the WebView and shows the sign-in screen', async () => {
    const webview = (await browser.getContexts()).find((c) => c.startsWith('WEBVIEW'));
    if (!webview) throw new Error('WebView context not found');
    await browser.switchContext(webview);
    expect(await browser.getTitle()).toBe('SkyPass');
  });
});
