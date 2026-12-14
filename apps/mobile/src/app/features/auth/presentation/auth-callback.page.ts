import { ChangeDetectionStrategy, Component, inject, type OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonSpinner } from '@ionic/angular/standalone';
import { I18n } from '../../../core/i18n/i18n.service';
import { AuthStore } from '../application/auth.store';

/** Landing route for the browser (web) build, where the redirect comes back as a normal page load. */
@Component({
  selector: 'sp-auth-callback-page',
  standalone: true,
  imports: [IonContent, IonSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ion-content class="ion-text-center ion-padding"
    ><ion-spinner [attr.aria-label]="i18n.t('signIn.working')"
  /></ion-content>`,
})
export class AuthCallbackPageComponent implements OnInit {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    await this.auth.handleRedirect(window.location.href);
    await this.router.navigateByUrl(this.auth.status() === 'signed-in' ? '/trips' : '/sign-in', {
      replaceUrl: true,
    });
  }
}
