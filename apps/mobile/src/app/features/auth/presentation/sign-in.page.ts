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
      justify-content: flex-end;
      gap: var(--sp-space-4);
      min-block-size: 100%;
      padding: var(--sp-space-6);
      background: var(--sp-gradient-brand);
      color: var(--sp-on-brand);
    }
    .toggle {
      align-self: flex-end;
      margin-block-end: auto;
      --sp-toggle-color: var(--sp-on-brand);
    }
    .mark {
      inline-size: 4.5rem;
      block-size: 4.5rem;
      padding: 1rem;
      border-radius: 1.5rem;
      background: rgb(255 255 255 / 16%);
    }
    :host-context([dir='rtl']) .mark {
      transform: scaleX(-1);
    }
    h1 {
      margin: 0;
      font-size: 2.5rem;
      font-weight: 800;
      line-height: 1.1;
    }
    p {
      margin: 0;
      font-size: var(--sp-font-size-lg);
      color: rgb(255 255 255 / 88%);
    }
    .notice {
      padding: var(--sp-space-3);
      border-radius: var(--sp-radius-sm);
      background: var(--sp-color-warning-bg);
      color: var(--sp-color-warning-fg);
      font-size: var(--sp-font-size-md);
    }
    ion-button {
      --background: #fff;
      --color: #00566a;
    }
    ion-button[fill='outline'] {
      --background: transparent;
      --color: #fff;
      --border-color: #fff;
    }
  `,
  template: `
    <ion-content>
      <main>
        <sp-language-toggle class="toggle" />
        <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M21 3 3 10.5l6.5 2.5L12 20z" fill="#fff" />
        </svg>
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
