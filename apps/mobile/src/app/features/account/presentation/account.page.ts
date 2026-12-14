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
import { NOTICE_TEXT } from '../../auth/presentation/auth-notice';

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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button defaultHref="/trips" text="Trips"
        /></ion-buttons>
        <ion-title>Account</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-list [inset]="true">
        <ion-item>
          <ion-label>
            <h2>Signed in as</h2>
            <p>{{ auth.username() ?? 'Traveller' }}</p>
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-toggle
            [checked]="auth.biometricEnabled()"
            [disabled]="!auth.biometricAvailable()"
            (ionChange)="toggleBiometric($event.detail.checked)"
          >
            Biometric unlock
          </ion-toggle>
        </ion-item>
      </ion-list>

      @if (auth.compromised()) {
        <p role="alert">
          This device appears to be modified, so biometric unlock is switched off and your session
          is kept in memory only.
        </p>
      } @else if (!auth.biometricAvailable()) {
        <ion-note>Set up a fingerprint or face on this device to enable biometric unlock.</ion-note>
      }
      @if (notice(); as text) {
        <p role="status">{{ text }}</p>
      }

      <ion-button fill="outline" (click)="checkApi()">Check API connection</ion-button>
      @if (apiResult(); as result) {
        <p role="status">{{ result }}</p>
      }

      <ion-button color="danger" expand="block" class="ion-margin-top" (click)="signOut()"
        >Sign out</ion-button
      >
    </ion-content>
  `,
})
export class AccountPageComponent {
  protected readonly auth = inject(AuthStore);
  private readonly api = inject(API_CLIENT);
  private readonly router = inject(Router);
  protected readonly apiResult = signal<string | undefined>(undefined);

  protected notice(): string | undefined {
    const notice = this.auth.notice();
    return notice ? NOTICE_TEXT[notice] : undefined;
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
          ? `API says: ${data.subject} (${data.scopes.join(', ')})`
          : `API returned ${response.status}`,
      );
    } catch {
      this.apiResult.set('The API is unreachable.');
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/sign-in', { replaceUrl: true });
  }
}
