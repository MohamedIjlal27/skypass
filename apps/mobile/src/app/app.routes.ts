import type { Routes } from '@angular/router';

export const appRoutes: Routes = [
  {
    path: 'trips',
    loadChildren: () => import('./features/trips/trips.routes').then((m) => m.tripsRoutes),
  },
  { path: '', pathMatch: 'full', redirectTo: 'trips' },
];
