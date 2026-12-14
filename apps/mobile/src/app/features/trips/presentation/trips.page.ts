import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { BadgeComponent, FlightCardComponent } from '@skypass/design-system';
import type { Booking, FlightEvent } from '@skypass/domain';
import { TripsStore } from '../application/trips.store';
import { presentStatus } from './flight-status.presenter';
import { Analytics } from '../../../core/analytics/analytics.service';
import { I18n } from '../../../core/i18n/i18n.service';
import { describeAlert, flightLabel } from './trip.presenter';

@Component({
  selector: 'sp-trips-page',
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    RouterLink,
    FlightCardComponent,
    BadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .banner {
      margin: 0 0 var(--sp-space-3, 0.75rem);
      padding: 0.625rem 0.875rem;
      border-radius: var(--sp-radius-sm);
      background: var(--sp-color-warning-bg);
      color: var(--sp-color-warning-fg);
      font-size: var(--sp-font-size-sm);
    }
    a.trip {
      display: block;
      margin-bottom: 0.75rem;
      color: inherit;
      text-decoration: none;
      border-radius: var(--sp-radius-md);
    }
    a.trip:focus-visible {
      outline: 3px solid var(--sp-color-focus);
      outline-offset: 2px;
    }
    .empty {
      color: var(--sp-color-text-muted);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ i18n.t('trips.title') }}</ion-title>
        <ion-buttons slot="end"
          ><ion-button routerLink="/account">{{ i18n.t('trips.account') }}</ion-button></ion-buttons
        >
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <div role="status">
        @if (trips.stale()) {
          <p class="banner">
            {{ i18n.t(trips.offline() ? 'trips.offline' : 'trips.unreachable') }}
          </p>
        }
        @for (alert of trips.alerts(); track alert.flightNumber) {
          <p class="banner">
            {{ describe(alert) }}
          </p>
        }
        @if (trips.alerts().length > 0) {
          <ion-button size="small" fill="clear" (click)="trips.dismissNotices()"
            >Dismiss updates</ion-button
          >
        }
        @if (analytics.consent() === 'unset') {
          <section class="banner" aria-labelledby="consent-title">
            <h2 id="consent-title">{{ i18n.t('consent.title') }}</h2>
            <p>{{ i18n.t('consent.body') }}</p>
            <ion-button size="small" (click)="analytics.setConsent(true)">{{
              i18n.t('consent.accept')
            }}</ion-button>
            <ion-button size="small" fill="outline" (click)="analytics.setConsent(false)">{{
              i18n.t('consent.decline')
            }}</ion-button>
          </section>
        }
        @if (trips.pendingCount() > 0) {
          <p class="banner">{{ i18n.plural('trips.pending', trips.pendingCount()) }}</p>
        }
      </div>

      @for (booking of trips.bookings(); track booking.id) {
        <a class="trip" [routerLink]="['/trips', booking.id]" [attr.aria-label]="label(booking)">
          <sp-flight-card
            [flightNumber]="booking.flight.number"
            [origin]="booking.flight.origin"
            [destination]="booking.flight.destination"
            [departure]="i18n.formatDateTime(booking.flight.departsAt)"
          >
            <sp-badge [tone]="status(booking.flight.status).tone">{{
              i18n.t(status(booking.flight.status).label)
            }}</sp-badge>
          </sp-flight-card>
        </a>
      } @empty {
        <p class="empty">
          {{ i18n.t(trips.isLoaded() ? 'trips.empty' : 'trips.loading') }}
        </p>
      }
    </ion-content>
  `,
})
export class TripsPageComponent {
  protected readonly trips = inject(TripsStore);
  protected readonly status = presentStatus;
  protected readonly i18n = inject(I18n);
  protected readonly analytics = inject(Analytics);
  protected readonly label = (booking: Booking) => flightLabel(this.i18n, booking);
  protected readonly describe = (event: FlightEvent) => describeAlert(this.i18n, event);

  protected async refresh(event: CustomEvent): Promise<void> {
    await this.trips.sync();
    (event.target as HTMLIonRefresherElement).complete();
  }
}
