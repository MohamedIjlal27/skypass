import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { Analytics } from './core/analytics/analytics.service';
import { I18n } from './core/i18n/i18n.service';
import { AuthStore } from './features/auth/application/auth.store';

@Component({
  selector: 'sp-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'auth.recordActivity()',
    '(document:keydown)': 'auth.recordActivity()',
    '(document:visibilitychange)': 'onVisibility()',
  },
  template: `<ion-app><ion-router-outlet /></ion-app>`,
})
export class AppComponent {
  protected readonly auth = inject(AuthStore);
  // Created at start-up so the document's language and direction are set before the first screen.
  protected readonly i18n = inject(I18n);

  private readonly analytics = inject(Analytics);

  constructor() {
    this.analytics.track('app_opened');
  }

  protected onVisibility(): void {
    this.auth.setForeground(!document.hidden);
    if (document.hidden) void this.analytics.flush();
  }
}
