import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { BadgeComponent, FlightCardComponent } from '@skypass/design-system';
import type { FlightStatus } from '@skypass/domain';
import { presentStatus } from './flight-status.presenter';

// Static until the offline trips store lands in phase 3.
const NEXT_FLIGHT = {
  flightNumber: 'AA 204',
  origin: { code: 'SHJ', city: 'Sharjah' },
  destination: { code: 'MCT', city: 'Muscat' },
  departure: 'Today, 14:05',
  status: 'delayed' as FlightStatus,
};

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
    RouterLink,
    FlightCardComponent,
    BadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>My trips</ion-title>
        <ion-buttons slot="end"><ion-button routerLink="/account">Account</ion-button></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <sp-flight-card
        [flightNumber]="flight.flightNumber"
        [origin]="flight.origin"
        [destination]="flight.destination"
        [departure]="flight.departure"
      >
        <sp-badge [tone]="status.tone">{{ status.label }}</sp-badge>
      </sp-flight-card>
    </ion-content>
  `,
})
export class TripsPageComponent {
  protected readonly flight = NEXT_FLIGHT;
  protected readonly status = presentStatus(NEXT_FLIGHT.status);
}
