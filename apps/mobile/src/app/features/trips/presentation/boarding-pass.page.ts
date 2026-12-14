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
import { Analytics } from '../../../core/analytics/analytics.service';
import { I18n } from '../../../core/i18n/i18n.service';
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
      padding: 1.5rem;
      border-radius: var(--sp-radius-lg);
      box-shadow: var(--sp-shadow-card);
      background: #fff;
      color: #101828;
    }
    .route {
      display: flex;
      justify-content: space-between;
      font-size: var(--sp-font-size-xl);
      font-weight: 700;
    }
    :host-context([dir='rtl']) .arrow {
      display: inline-block;
      transform: scaleX(-1);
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
          ><ion-back-button [defaultHref]="'/trips/' + id()" [text]="i18n.t('nav.trip')"
        /></ion-buttons>
        <ion-title>{{ i18n.t('pass.title') }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (booking(); as b) {
        <section
          class="pass"
          [attr.aria-label]="i18n.t('pass.region', { flight: b.flight.number })"
        >
          <div class="route" aria-hidden="true">
            <span>{{ b.flight.origin.code }}</span><span>→</span
            ><span>{{ b.flight.destination.code }}</span>
          </div>
          <p class="name">{{ b.passenger.firstName }} {{ b.passenger.lastName }}</p>
          <sp-qr-code [value]="b.boardingPass.barcode" [label]="i18n.t('pass.barcode')" />
          <dl>
            <div>
              <dt>{{ i18n.t('pass.flight') }}</dt>
              <dd>{{ b.flight.number }}</dd>
            </div>
            <div>
              <dt>{{ i18n.t('pass.seat') }}</dt>
              <dd>{{ b.seat }}</dd>
            </div>
            <div>
              <dt>{{ i18n.t('pass.gate') }}</dt>
              <dd>{{ b.flight.gate ?? i18n.t('pass.gateTba') }}</dd>
            </div>
            <div>
              <dt>{{ i18n.t('pass.boards') }}</dt>
              <dd>{{ i18n.formatTime(b.boardingPass.boardingAt) }}</dd>
            </div>
            <div>
              <dt>{{ i18n.t('pass.departs') }}</dt>
              <dd>{{ i18n.formatDateTime(b.flight.departsAt) }}</dd>
            </div>
            <div>
              <dt>{{ i18n.t('pass.booking') }}</dt>
              <dd>{{ b.reference }}</dd>
            </div>
          </dl>
        </section>
      } @else {
        <p>{{ i18n.t('pass.unavailable') }}</p>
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
  protected readonly i18n = inject(I18n);
  private readonly analytics = inject(Analytics);

  constructor() {
    this.analytics.track('boarding_pass_opened');
  }

  ngOnInit(): void {
    const restore = this.screen.boost();
    this.destroyRef.onDestroy(() => void restore.then((undo) => undo()));
  }
}
