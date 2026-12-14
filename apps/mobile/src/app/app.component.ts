import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { AuthStore } from './features/auth/application/auth.store';

@Component({
  selector: 'sp-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'auth.recordActivity()',
    '(document:keydown)': 'auth.recordActivity()',
    '(document:visibilitychange)': 'auth.setForeground(!isHidden())',
  },
  template: `<ion-app><ion-router-outlet /></ion-app>`,
})
export class AppComponent {
  protected readonly auth = inject(AuthStore);

  protected isHidden(): boolean {
    return document.hidden;
  }
}
