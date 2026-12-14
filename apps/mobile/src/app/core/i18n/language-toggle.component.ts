import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/standalone';
import { Analytics } from '../analytics/analytics.service';
import { I18n } from './i18n.service';

/** Shows the name of the language you would switch to, in that language, so it is findable by anyone. */
@Component({
  selector: 'sp-language-toggle',
  standalone: true,
  imports: [IonButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Hosts on a dark hero set --sp-toggle-color; elsewhere it falls back to the primary colour.
  styles: `
    ion-button {
      --color: var(--sp-toggle-color, var(--sp-color-primary));
    }
  `,
  template: `<ion-button
    fill="clear"
    [attr.lang]="i18n.language() === 'en' ? 'ar' : 'en'"
    [attr.aria-label]="i18n.t('lang.switchLabel')"
    (click)="switch()"
    >{{ i18n.t('lang.switch') }}</ion-button
  >`,
})
export class LanguageToggleComponent {
  protected readonly i18n = inject(I18n);
  private readonly analytics = inject(Analytics);

  protected switch(): void {
    this.i18n.toggle();
    this.analytics.track('language_changed');
  }
}
