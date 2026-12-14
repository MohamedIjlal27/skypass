import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent } from '@ionic/angular/standalone';
import { AuthStore } from '../application/auth.store';
import { NOTICE_TEXT } from './auth-notice';

@Component({
  selector: 'sp-sign-in-page',
  standalone: true,
  imports: [IonContent, IonButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    main {
      display: flex;
      flex-direction: column;
      gap: var(--sp-space-4);
      justify-content: center;
      min-block-size: 100%;
      padding-inline: var(--sp-space-6);
    }
    h1 {
      margin: 0;
      font-size: var(--sp-font-size-xl);
    }
    p {
      margin: 0;
      color: var(--sp-color-text-muted);
    }
    .notice {
      padding: var(--sp-space-3);
      border-radius: var(--sp-radius-sm);
      background: var(--sp-color-warning-bg);
      color: var(--sp-color-warning-fg);
    }
  `,
  template: `
    <ion-content>
      <main>
        <h1>Aurora Air</h1>
        <p>Your trips and boarding passes, wherever you are.</p>
        @if (notice(); as text) {
          <p class="notice" role="alert">{{ text }}</p>
        }
        @if (auth.status() === 'locked') {
          <ion-button expand="block" (click)="auth.unlock()">Unlock with biometrics</ion-button>
          <ion-button expand="block" fill="outline" (click)="auth.signIn()"
            >Sign in with password</ion-button
          >
        } @else {
          <ion-button expand="block" (click)="auth.signIn()">Sign in</ion-button>
        }
      </main>
    </ion-content>
  `,
})
export class SignInPageComponent {
  protected readonly auth = inject(AuthStore);

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.auth.status() === 'signed-in')
        void router.navigateByUrl('/trips', { replaceUrl: true });
    });
  }

  protected notice(): string | undefined {
    const notice = this.auth.notice();
    return notice ? NOTICE_TEXT[notice] : undefined;
  }
}
