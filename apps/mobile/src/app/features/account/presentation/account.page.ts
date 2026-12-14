import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { AuthStore } from '../../auth/application/auth.store';
import { API_CLIENT } from '../../auth/application/ports';
import { Analytics } from '../../../core/analytics/analytics.service';
import { I18n } from '../../../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../../../core/i18n/language-toggle.component';
import { noticeKey } from '../../auth/presentation/auth-notice';

@Component({
  selector: 'sp-account-page',
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonToggle,
    IonButton,
    LanguageToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button defaultHref="/trips" [text]="i18n.t('nav.trips')"
        /></ion-buttons>
        <ion-title>{{ i18n.t('account.title') }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-list [inset]="true">
        <ion-item>
          <ion-label>
            <h2>{{ i18n.t('account.signedInAs') }}</h2>
            <p>{{ auth.username() ?? i18n.t('account.traveller') }}</p>
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-toggle
            [checked]="auth.biometricEnabled()"
            [disabled]="!auth.biometricAvailable()"
            (ionChange)="toggleBiometric($event.detail.checked)"
          >
            {{ i18n.t('account.biometric') }}
          </ion-toggle>
        </ion-item>
      </ion-list>

      @if (auth.compromised()) {
        <p role="alert">{{ i18n.t('account.compromised') }}</p>
      } @else if (!auth.biometricAvailable()) {
        <ion-note>{{ i18n.t('account.noBiometric') }}</ion-note>
      }
      @if (notice(); as text) {
        <p role="status">{{ text }}</p>
      }

      <ion-list [inset]="true">
        <ion-item>
          <ion-label>{{ i18n.t('account.language') }}</ion-label>
          <sp-language-toggle />
        </ion-item>
        <ion-item>
          <ion-toggle
            [checked]="analytics.consent() === 'granted'"
            (ionChange)="analytics.setConsent($event.detail.checked)"
          >
            {{ i18n.t('account.analytics') }}
            <ion-note color="medium" class="ion-text-wrap">{{
              i18n.t('account.analyticsHint')
            }}</ion-note>
          </ion-toggle>
        </ion-item>
      </ion-list>

      <ion-button fill="outline" (click)="checkApi()">{{ i18n.t('account.checkApi') }}</ion-button>
      @if (apiResult(); as result) {
        <p role="status">{{ result }}</p>
      }

      <ion-button color="danger" expand="block" class="ion-margin-top" (click)="signOut()">{{
        i18n.t('account.signOut')
      }}</ion-button>
    </ion-content>
  `,
})
export class AccountPageComponent {
  protected readonly auth = inject(AuthStore);
  protected readonly i18n = inject(I18n);
  protected readonly analytics = inject(Analytics);
  private readonly api = inject(API_CLIENT);
  private readonly router = inject(Router);
  protected readonly apiResult = signal<string | undefined>(undefined);

  protected notice(): string | undefined {
    const notice = this.auth.notice();
    return notice ? this.i18n.t(noticeKey(notice)) : undefined;
  }

  protected async toggleBiometric(enabled: boolean): Promise<void> {
    if (enabled === this.auth.biometricEnabled()) return;
    if (enabled) await this.auth.enableBiometric();
    else await this.auth.disableBiometric();
  }

  protected async checkApi(): Promise<void> {
    try {
      const { data, response } = await this.api.GET('/me');
      this.apiResult.set(
        data
          ? this.i18n.t('account.apiSays', {
              subject: data.subject,
              scopes: data.scopes.join(', '),
            })
          : this.i18n.t('account.apiStatus', { status: response.status }),
      );
    } catch {
      this.apiResult.set(this.i18n.t('account.apiDown'));
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/sign-in', { replaceUrl: true });
  }
}
