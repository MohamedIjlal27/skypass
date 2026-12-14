import type { Routes } from '@angular/router';

export const tripsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./presentation/trips.page').then((m) => m.TripsPageComponent),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./presentation/trip-detail.page').then((m) => m.TripDetailPageComponent),
  },
  {
    path: ':id/help',
    loadComponent: () => import('./presentation/help.page').then((m) => m.HelpPageComponent),
  },
  {
    path: ':id/boarding-pass',
    loadComponent: () =>
      import('./presentation/boarding-pass.page').then((m) => m.BoardingPassPageComponent),
  },
];
