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
import { isDisrupted, MEAL_PREFERENCES, type MealPreference } from '@skypass/domain';
import { TripsStore } from '../application/trips.store';
import { presentStatus } from './flight-status.presenter';
import {
  describeNotice,
  flightLabel,
  formatDeparture,
  formatTime,
  MEAL_LABELS,
} from './trip.presenter';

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
      gap: 0.5rem 1rem;
      margin: 1rem 0;
    }
    dt {
      color: var(--sp-color-text-muted);
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
    h2 {
      font-size: var(--sp-font-size-lg);
    }
    .notice {
      padding: 0.625rem 0.875rem;
      border-radius: var(--sp-radius-sm);
      background: var(--sp-color-warning-bg);
      color: var(--sp-color-warning-fg);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button defaultHref="/trips" text="Trips"
        /></ion-buttons>
        <ion-title>{{ booking()?.flight?.number ?? 'Trip' }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (booking(); as b) {
        <sp-flight-card
          [flightNumber]="b.flight.number"
          [origin]="b.flight.origin"
          [destination]="b.flight.destination"
          [departure]="departure(b.flight.departsAt)"
          [label]="label(b)"
        >
          <sp-badge [tone]="status(b.flight.status).tone">{{
            status(b.flight.status).label
          }}</sp-badge>
        </sp-flight-card>

        <div role="status">
          @for (message of messages(); track $index) {
            <p class="notice">{{ message }}</p>
          }
        </div>

        <dl>
          <dt>Booking</dt>
          <dd>{{ b.reference }}</dd>
          <dt>Seat</dt>
          <dd>{{ b.seat }} · {{ b.cabin }}</dd>
          <dt>Boarding</dt>
          <dd>{{ time(b.boardingPass.boardingAt) }}</dd>
          <dt>Terminal / gate</dt>
          <dd>{{ b.flight.terminal ?? '—' }} / {{ b.flight.gate ?? 'To be announced' }}</dd>
        </dl>

        <ion-button expand="block" [routerLink]="['/trips', b.id, 'boarding-pass']"
          >Boarding pass</ion-button
        >
        @if (disrupted()) {
          <ion-button expand="block" color="warning" [routerLink]="['/trips', b.id, 'help']"
            >Get help with this flight</ion-button
          >
        }

        <h2>Preferences</h2>
        <ion-list lines="full">
          <ion-item>
            <ion-select
              label="Meal"
              interface="action-sheet"
              [value]="b.preferences.meal"
              (ionChange)="setMeal($event.detail.value)"
            >
              @for (meal of meals; track meal) {
                <ion-select-option [value]="meal">{{ mealLabels[meal] }}</ion-select-option>
              }
            </ion-select>
          </ion-item>
          <ion-item>
            <ion-toggle
              [checked]="b.preferences.wheelchairAssistance"
              (ionChange)="setAssistance($event.detail.checked)"
              >Wheelchair assistance</ion-toggle
            >
          </ion-item>
        </ion-list>
      } @else {
        <p>This trip is not available.</p>
      }
    </ion-content>
  `,
})
export class TripDetailPageComponent {
  private readonly trips = inject(TripsStore);
  readonly id = input.required<string>();

  protected readonly booking = computed(() => this.trips.find(this.id()));
  protected readonly messages = computed(() =>
    this.trips
      .notices()
      .filter((notice) => notice.bookingId === this.id())
      .map(describeNotice),
  );
  protected readonly disrupted = computed(() => {
    const booking = this.booking();
    return booking ? isDisrupted(booking.flight.status) : false;
  });
  protected readonly meals = MEAL_PREFERENCES;
  protected readonly mealLabels = MEAL_LABELS;
  protected readonly status = presentStatus;
  protected readonly departure = formatDeparture;
  protected readonly time = formatTime;
  protected readonly label = flightLabel;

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
