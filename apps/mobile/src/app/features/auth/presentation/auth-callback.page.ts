import { ChangeDetectionStrategy, Component, inject, type OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonSpinner } from '@ionic/angular/standalone';
import { AuthStore } from '../application/auth.store';

/** Landing route for the browser (web) build, where the redirect comes back as a normal page load. */
@Component({
  selector: 'sp-auth-callback-page',
  standalone: true,
  imports: [IonContent, IonSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ion-content class="ion-text-center ion-padding"
    ><ion-spinner aria-label="Signing you in"
  /></ion-content>`,
})
export class AuthCallbackPageComponent implements OnInit {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    await this.auth.handleRedirect(window.location.href);
    await this.router.navigateByUrl(this.auth.status() === 'signed-in' ? '/trips' : '/sign-in', {
      replaceUrl: true,
    });
  }
}
