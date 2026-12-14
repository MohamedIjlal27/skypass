import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface Airport {
  code: string;
  city: string;
}

@Component({
  selector: 'sp-flight-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flight-card.component.html',
  styleUrl: './flight-card.component.scss',
})
export class FlightCardComponent {
  readonly flightNumber = input.required<string>();
  readonly origin = input.required<Airport>();
  readonly destination = input.required<Airport>();
  /** Already formatted for the active locale; formatting is a presentation concern. */
  readonly departure = input.required<string>();
  /** Translated summary for screen readers, e.g. "Flight AUR 204, Sharjah to Muscat". */
  readonly label = input<string>();
}
