import { inject, type Provider } from '@angular/core';
import { createApiClient } from '@skypass/data-access';
import { AuthStore } from '../application/auth.store';
import { API_CLIENT, AUTH_CONFIG } from '../application/ports';

export const provideApiClient = (): Provider => ({
  provide: API_CLIENT,
  useFactory: () => {
    const auth = inject(AuthStore);
    const client = createApiClient(inject(AUTH_CONFIG).apiBaseUrl);
    client.use({
      async onRequest({ request }) {
        const token = await auth.getAccessToken();
        if (token) request.headers.set('Authorization', `Bearer ${token}`);
        return request;
      },
    });
    return client;
  },
});
