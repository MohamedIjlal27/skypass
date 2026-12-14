import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent } from '@ionic/angular/standalone';
import { AuthStore } from '../application/auth.store';
import { I18n } from '../../../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../../../core/i18n/language-toggle.component';
import { noticeKey } from './auth-notice';

@Component({
  selector: 'sp-sign-in-page',
  standalone: true,
  imports: [IonContent, IonButton, LanguageToggleComponent],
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
        <sp-language-toggle />
        <h1>{{ i18n.t('app.name') }}</h1>
        <p>{{ i18n.t('signIn.tagline') }}</p>
        @if (notice(); as text) {
          <p class="notice" role="alert">{{ text }}</p>
        }
        @if (auth.status() === 'locked') {
          <ion-button expand="block" (click)="auth.unlock()">{{
            i18n.t('signIn.unlock')
          }}</ion-button>
          <ion-button expand="block" fill="outline" (click)="auth.signIn()">{{
            i18n.t('signIn.password')
          }}</ion-button>
        } @else {
          <ion-button expand="block" (click)="auth.signIn()">{{
            i18n.t('signIn.signIn')
          }}</ion-button>
        }
      </main>
    </ion-content>
  `,
})
export class SignInPageComponent {
  protected readonly auth = inject(AuthStore);
  protected readonly i18n = inject(I18n);

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.auth.status() === 'signed-in')
        void router.navigateByUrl('/trips', { replaceUrl: true });
    });
  }

  protected notice(): string | undefined {
    const notice = this.auth.notice();
    return notice ? this.i18n.t(noticeKey(notice)) : undefined;
  }
}
