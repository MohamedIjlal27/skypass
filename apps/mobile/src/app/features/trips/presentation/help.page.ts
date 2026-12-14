import { ChangeDetectionStrategy, Component, inject, input, resource, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import type { RecoveryOption } from '@skypass/domain';
import type { RecoveryAdvice } from '../application/ports';
import { TripsStore } from '../application/trips.store';
import { I18n } from '../../../core/i18n/i18n.service';
import type { MessageKey } from '../../../core/i18n/messages.en';

const REFUSAL: Record<'changed' | 'refused' | 'unreachable', MessageKey> = {
  changed: 'help.changed',
  refused: 'help.refused',
  unreachable: 'help.unreachable',
};

@Component({
  selector: 'sp-help-page',
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonButton,
    IonSpinner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .summary {
      padding: 1rem;
      border-radius: var(--sp-radius-md);
      background: var(--sp-color-surface);
      border: 1px solid var(--sp-color-border);
    }
    .source {
      margin: 0.5rem 0 0;
      font-size: var(--sp-font-size-sm);
      color: var(--sp-color-text-muted);
    }
    ul {
      list-style: none;
      padding: 0;
      margin: 1rem 0;
    }
    li {
      margin-bottom: 0.75rem;
      padding: 1rem;
      border-radius: var(--sp-radius-md);
      border: 1px solid var(--sp-color-border);
    }
    h2 {
      font-size: var(--sp-font-size-lg);
    }
    h3 {
      margin: 0 0 0.25rem;
      font-size: var(--sp-font-size-md);
    }
    li p {
      margin: 0 0 0.5rem;
      color: var(--sp-color-text-muted);
    }
    .error {
      color: var(--sp-color-danger-fg);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button [defaultHref]="'/trips/' + id()" [text]="i18n.t('nav.trip')"
        /></ion-buttons>
        <ion-title>{{ i18n.t('help.title') }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (trips.offline()) {
        <p role="status">
          Recovery options need a connection. They will appear once you are online.
        </p>
      } @else if (advice.isLoading()) {
        <ion-spinner [attr.aria-label]="i18n.t('help.loading')" />
      } @else if (advice.error()) {
        <p class="error" role="alert">{{ i18n.t('help.error') }}</p>
        <ion-button fill="outline" (click)="advice.reload()">{{ i18n.t('help.retry') }}</ion-button>
      } @else if (advice.value(); as plan) {
        <section class="summary" role="status">
          <p>{{ plan.explanation.text }}</p>
          <p class="source">
            {{ i18n.t(plan.explanation.source === 'ai' ? 'help.source.ai' : 'help.source.rules') }}
            {{ i18n.t('help.rulesNote') }}
          </p>
        </section>

        @if (plan.options.length > 0) {
          <h2>{{ i18n.t('help.options') }}</h2>
          <ul>
            @for (option of plan.options; track $index) {
              <li>
                <h3>{{ title(option) }}</h3>
                <p>{{ detail(option) }}</p>
                @if (option.kind === 'rebook' && option.flight; as flight) {
                  <ion-button (click)="confirmRebook(flight.number)">{{
                    i18n.t('help.move', { flight: flight.number })
                  }}</ion-button>
                }
              </li>
            }
          </ul>
        }
        @if (message()) {
          <p class="error" role="alert">{{ message() }}</p>
        }
      }
    </ion-content>
  `,
})
export class HelpPageComponent {
  protected readonly trips = inject(TripsStore);
  protected readonly i18n = inject(I18n);
  private readonly alerts = inject(AlertController);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly advice = resource<
    RecoveryAdvice | undefined,
    { id: string; language: 'en' | 'ar' } | undefined
  >({
    // Reading the language here re-fetches the explanation when it is switched.
    params: () =>
      this.trips.offline() ? undefined : { id: this.id(), language: this.i18n.language() },
    loader: ({ params }) =>
      params ? this.trips.advice(params.id, params.language) : Promise.resolve(undefined),
  });
  protected readonly message = signal('');

  protected title(option: RecoveryOption): string {
    switch (option.kind) {
      case 'rebook':
        return `${option.flight.number} · ${this.i18n.formatDateTime(option.flight.departsAt)}`;
      case 'refund':
        return this.i18n.t('help.refund');
      case 'meal-voucher':
        return this.i18n.t('help.meal');
      case 'hotel':
        return this.i18n.t('help.hotel');
    }
  }

  protected detail(option: RecoveryOption): string {
    switch (option.kind) {
      case 'rebook':
        return this.i18n.t('help.rebookDetail');
      case 'refund':
        return this.i18n.t('help.refundDetail');
      case 'meal-voucher':
        return this.i18n.t('help.mealDetail');
      case 'hotel':
        return this.i18n.t('help.hotelDetail');
    }
  }

  protected async confirmRebook(flightNumber: string): Promise<void> {
    const alert = await this.alerts.create({
      header: this.i18n.t('help.confirmHeader', { flight: flightNumber }),
      message: this.i18n.t('help.confirmMessage'),
      buttons: [
        { text: this.i18n.t('help.keep'), role: 'cancel' },
        { text: this.i18n.t('help.confirm'), role: 'confirm' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm') return;

    const outcome = await this.trips.rebook(this.id(), flightNumber);
    if (outcome === 'done') await this.router.navigate(['/trips', this.id()]);
    else {
      this.message.set(this.i18n.t(REFUSAL[outcome]));
      this.advice.reload();
    }
  }
}
