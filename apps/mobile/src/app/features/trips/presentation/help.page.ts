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
import { formatDeparture } from './trip.presenter';

const REFUSAL: Record<'changed' | 'refused' | 'unreachable', string> = {
  changed: 'Your booking changed while you were reading. Please review the options again.',
  refused: 'That option is no longer available.',
  unreachable: 'Could not reach Aurora Air. Check your connection and try again.',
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
          ><ion-back-button [defaultHref]="'/trips/' + id()" text="Trip"
        /></ion-buttons>
        <ion-title>Help with your flight</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (trips.offline()) {
        <p role="status">
          Recovery options need a connection. They will appear once you are online.
        </p>
      } @else if (advice.isLoading()) {
        <ion-spinner aria-label="Loading your options" />
      } @else if (advice.error()) {
        <p class="error" role="alert">Could not load your options.</p>
        <ion-button fill="outline" (click)="advice.reload()">Try again</ion-button>
      } @else if (advice.value(); as plan) {
        <section class="summary" role="status">
          <p>{{ plan.explanation.text }}</p>
          <p class="source">
            {{
              plan.explanation.source === 'ai'
                ? 'Wording written by AI from the facts of your flight.'
                : 'Automated guidance.'
            }}
            Options always come from Aurora Air’s rules.
          </p>
        </section>

        @if (plan.options.length > 0) {
          <h2>Your options</h2>
          <ul>
            @for (option of plan.options; track $index) {
              <li>
                <h3>{{ title(option) }}</h3>
                <p>{{ detail(option) }}</p>
                @if (option.kind === 'rebook' && option.flight; as flight) {
                  <ion-button (click)="confirmRebook(flight.number)"
                    >Move me to {{ flight.number }}</ion-button
                  >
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
  private readonly alerts = inject(AlertController);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly advice = resource<RecoveryAdvice | undefined, string | undefined>({
    params: () => (this.trips.offline() ? undefined : this.id()),
    loader: ({ params }) => (params ? this.trips.advice(params) : Promise.resolve(undefined)),
  });
  protected readonly message = signal('');

  protected title(option: RecoveryOption): string {
    switch (option.kind) {
      case 'rebook':
        return `${option.flight.number} · ${formatDeparture(option.flight.departsAt)}`;
      case 'refund':
        return 'Refund';
      case 'meal-voucher':
        return 'Meal voucher';
      case 'hotel':
        return 'Hotel';
    }
  }

  protected detail(option: RecoveryOption): string {
    switch (option.kind) {
      case 'rebook':
        return 'Your boarding pass is replaced and your seat preference is kept.';
      case 'refund':
        return 'Ask at any Aurora Air desk and show your booking reference.';
      case 'meal-voucher':
        return 'Collect it at any Aurora Air desk in the airport.';
      case 'hotel':
        return 'Ask at an Aurora Air desk; staff will arrange a room.';
    }
  }

  protected async confirmRebook(flightNumber: string): Promise<void> {
    const alert = await this.alerts.create({
      header: `Move to ${flightNumber}?`,
      message: 'Your current boarding pass will stop working and a new one is issued.',
      buttons: [
        { text: 'Keep my flight', role: 'cancel' },
        { text: 'Move me', role: 'confirm' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm') return;

    const outcome = await this.trips.rebook(this.id(), flightNumber);
    if (outcome === 'done') await this.router.navigate(['/trips', this.id()]);
    else {
      this.message.set(REFUSAL[outcome]);
      this.advice.reload();
    }
  }
}
