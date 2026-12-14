import { type ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { provideAuth } from './features/auth/auth.providers';
import { provideTrips } from './features/trips/trips.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes, withComponentInputBinding()),
    provideIonicAngular({ mode: 'ios' }),
    provideAuth(environment),
    provideTrips(),
  ],
};
