import { SecureAuthWeb } from './web';

describe('SecureAuthWeb', () => {
  const plugin = new SecureAuthWeb();

  it('reports no biometrics and no stored secret', async () => {
    expect(await plugin.getCapabilities()).toEqual({
      biometry: 'none',
      enrolled: false,
      hardwareBacked: false,
    });
    expect(await plugin.hasSecret()).toEqual({ exists: false });
  });

  it('refuses to hold secrets', async () => {
    await expect(plugin.storeSecret()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    await expect(plugin.retrieveSecret()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    await expect(plugin.getDatabaseKey()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
  });

  it('does not claim to have inspected the host', async () => {
    expect(await plugin.checkIntegrity()).toEqual({
      checked: false,
      compromised: false,
      signals: [],
    });
  });
});
