import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  type OnInit,
} from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ScreenBoost } from '../application/ports';
import { TripsStore } from '../application/trips.store';
import { formatDeparture, formatTime } from './trip.presenter';
import { QrCodeComponent } from './qr-code.component';

/** Deliberately light-on-dark-agnostic: scanners need black on white, whatever the app theme. */
@Component({
  selector: 'sp-boarding-pass-page',
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    QrCodeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pass {
      max-width: 22rem;
      margin: 0 auto;
      padding: 1.25rem;
      border-radius: var(--sp-radius-md);
      background: #fff;
      color: #101828;
    }
    .route {
      display: flex;
      justify-content: space-between;
      font-size: var(--sp-font-size-xl);
      font-weight: 700;
    }
    .name {
      margin: 0.25rem 0 1rem;
      text-transform: uppercase;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.75rem;
      margin: 1rem 0 0;
    }
    dt {
      font-size: var(--sp-font-size-sm);
      color: #475467;
    }
    dd {
      margin: 0;
      font-size: var(--sp-font-size-lg);
      font-weight: 700;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button [defaultHref]="'/trips/' + id()" text="Trip"
        /></ion-buttons>
        <ion-title>Boarding pass</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (booking(); as b) {
        <section class="pass" [attr.aria-label]="'Boarding pass for ' + b.flight.number">
          <div class="route" aria-hidden="true">
            <span>{{ b.flight.origin.code }}</span><span>→</span
            ><span>{{ b.flight.destination.code }}</span>
          </div>
          <p class="name">{{ b.passenger.firstName }} {{ b.passenger.lastName }}</p>
          <sp-qr-code
            [value]="b.boardingPass.barcode"
            label="Boarding pass barcode, scan at the gate"
          />
          <dl>
            <div>
              <dt>Flight</dt>
              <dd>{{ b.flight.number }}</dd>
            </div>
            <div>
              <dt>Seat</dt>
              <dd>{{ b.seat }}</dd>
            </div>
            <div>
              <dt>Gate</dt>
              <dd>{{ b.flight.gate ?? 'TBA' }}</dd>
            </div>
            <div>
              <dt>Boards</dt>
              <dd>{{ time(b.boardingPass.boardingAt) }}</dd>
            </div>
            <div>
              <dt>Departs</dt>
              <dd>{{ departure(b.flight.departsAt) }}</dd>
            </div>
            <div>
              <dt>Booking</dt>
              <dd>{{ b.reference }}</dd>
            </div>
          </dl>
        </section>
      } @else {
        <p>This boarding pass is not available.</p>
      }
    </ion-content>
  `,
})
export class BoardingPassPageComponent implements OnInit {
  private readonly trips = inject(TripsStore);
  private readonly screen = inject(ScreenBoost);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();
  protected readonly booking = computed(() => this.trips.find(this.id()));
  protected readonly time = formatTime;
  protected readonly departure = formatDeparture;

  ngOnInit(): void {
    const restore = this.screen.boost();
    this.destroyRef.onDestroy(() => void restore.then((undo) => undo()));
  }
}
