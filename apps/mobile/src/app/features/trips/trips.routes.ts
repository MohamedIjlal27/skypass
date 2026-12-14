import type { Routes } from '@angular/router';

export const tripsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./presentation/trips.page').then((m) => m.TripsPageComponent),
  },
];
