import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { BadgeComponent, FlightCardComponent } from '@skypass/design-system';
import { type Booking, isDisrupted, MEAL_PREFERENCES, type MealPreference } from '@skypass/domain';
import type { MessageKey } from '../../../core/i18n/messages.en';
import { TripsStore } from '../application/trips.store';
import { presentStatus } from './flight-status.presenter';
import { Analytics } from '../../../core/analytics/analytics.service';
import { I18n } from '../../../core/i18n/i18n.service';
import { describeNotice, flightLabel } from './trip.presenter';

const MEAL_KEYS: Record<MealPreference, MessageKey> = {
  standard: 'meal.standard',
  vegetarian: 'meal.vegetarian',
  vegan: 'meal.vegan',
  halal: 'meal.halal',
};
const CABIN_KEYS: Record<Booking['cabin'], MessageKey> = {
  economy: 'cabin.economy',
  premium: 'cabin.premium',
  business: 'cabin.business',
};

@Component({
  selector: 'sp-trip-detail-page',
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
    IonSelect,
    IonSelectOption,
    IonToggle,
    IonButton,
    RouterLink,
    FlightCardComponent,
    BadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.75rem 1rem;
      margin: 1rem 0;
      padding: 1rem 1.25rem;
      border-radius: var(--sp-radius-md);
      background: var(--sp-color-surface);
      box-shadow: var(--sp-shadow-card);
    }
    dt {
      color: var(--sp-color-text-muted);
    }
    dd {
      margin: 0;
      font-weight: 700;
      text-align: end;
    }
    h2 {
      font-size: var(--sp-font-size-lg);
    }
    .notice {
      padding: 0.625rem 0.875rem;
      margin-block: 0.75rem;
      border-radius: var(--sp-radius-sm);
      background: var(--sp-color-warning-bg);
      color: var(--sp-color-warning-fg);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button defaultHref="/trips" [text]="i18n.t('nav.trips')"
        /></ion-buttons>
        <ion-title>{{ booking()?.flight?.number ?? i18n.t('nav.trip') }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (booking(); as b) {
        <sp-flight-card
          [flightNumber]="b.flight.number"
          [origin]="b.flight.origin"
          [destination]="b.flight.destination"
          [departure]="i18n.formatDateTime(b.flight.departsAt)"
          [label]="label(b)"
        >
          <sp-badge [tone]="status(b.flight.status).tone">{{
            i18n.t(status(b.flight.status).label)
          }}</sp-badge>
        </sp-flight-card>

        <div role="status">
          @for (message of messages(); track $index) {
            <p class="notice">{{ message }}</p>
          }
        </div>

        <dl>
          <dt>{{ i18n.t('detail.booking') }}</dt>
          <dd>{{ b.reference }}</dd>
          <dt>{{ i18n.t('detail.seat') }}</dt>
          <dd>{{ b.seat }} · {{ i18n.t(cabinKeys[b.cabin]) }}</dd>
          <dt>{{ i18n.t('detail.boarding') }}</dt>
          <dd>{{ i18n.formatTime(b.boardingPass.boardingAt) }}</dd>
          <dt>{{ i18n.t('detail.terminalGate') }}</dt>
          <dd>
            <bdi>{{ b.flight.terminal ?? '—' }}</bdi> /
            <bdi>{{ b.flight.gate ?? i18n.t('detail.tba') }}</bdi>
          </dd>
        </dl>

        <ion-button expand="block" [routerLink]="['/trips', b.id, 'boarding-pass']">{{
          i18n.t('detail.boardingPass')
        }}</ion-button>
        @if (disrupted()) {
          <ion-button expand="block" color="warning" [routerLink]="['/trips', b.id, 'help']">{{
            i18n.t('detail.help')
          }}</ion-button>
        }

        <h2>{{ i18n.t('detail.preferences') }}</h2>
        <ion-list lines="full">
          <ion-item>
            <ion-select
              [label]="i18n.t('detail.meal')"
              interface="action-sheet"
              [value]="b.preferences.meal"
              (ionChange)="setMeal($event.detail.value)"
            >
              @for (meal of meals; track meal) {
                <ion-select-option [value]="meal">{{ i18n.t(mealKeys[meal]) }}</ion-select-option>
              }
            </ion-select>
          </ion-item>
          <ion-item>
            <ion-toggle
              [checked]="b.preferences.wheelchairAssistance"
              (ionChange)="setAssistance($event.detail.checked)"
              >{{ i18n.t('detail.wheelchair') }}</ion-toggle
            >
          </ion-item>
        </ion-list>
      } @else {
        <p>{{ i18n.t('detail.unavailable') }}</p>
      }
    </ion-content>
  `,
})
export class TripDetailPageComponent {
  private readonly trips = inject(TripsStore);
  protected readonly i18n = inject(I18n);
  private readonly analytics = inject(Analytics);

  constructor() {
    this.analytics.track('trip_opened');
  }
  readonly id = input.required<string>();

  protected readonly booking = computed(() => this.trips.find(this.id()));
  protected readonly messages = computed(() =>
    this.trips
      .notices()
      .filter((notice) => notice.bookingId === this.id())
      .map((notice) => describeNotice(this.i18n, notice)),
  );
  protected readonly disrupted = computed(() => {
    const booking = this.booking();
    return booking ? isDisrupted(booking.flight.status) : false;
  });
  protected readonly meals = MEAL_PREFERENCES;
  protected readonly mealKeys = MEAL_KEYS;
  protected readonly cabinKeys = CABIN_KEYS;
  protected readonly status = presentStatus;
  protected readonly label = (booking: Booking) => flightLabel(this.i18n, booking);

  protected setMeal(meal: MealPreference): void {
    // ionChange also fires when the value is set from the model; only act on a real difference.
    if (meal !== this.booking()?.preferences.meal)
      void this.trips.setPreferences(this.id(), { meal });
  }

  protected setAssistance(wheelchairAssistance: boolean): void {
    if (wheelchairAssistance !== this.booking()?.preferences.wheelchairAssistance) {
      void this.trips.setPreferences(this.id(), { wheelchairAssistance });
    }
  }
}
