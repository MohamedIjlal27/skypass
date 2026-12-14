import type { Routes } from '@angular/router';
import { authGuard } from './features/auth/presentation/auth.guard';

export const appRoutes: Routes = [
  {
    path: 'sign-in',
    loadComponent: () =>
      import('./features/auth/presentation/sign-in.page').then((m) => m.SignInPageComponent),
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./features/auth/presentation/auth-callback.page').then(
        (m) => m.AuthCallbackPageComponent,
      ),
  },
  {
    path: 'account',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/account/presentation/account.page').then((m) => m.AccountPageComponent),
  },
  {
    path: 'trips',
    canActivate: [authGuard],
    loadChildren: () => import('./features/trips/trips.routes').then((m) => m.tripsRoutes),
  },
  { path: '', pathMatch: 'full', redirectTo: 'trips' },
];
