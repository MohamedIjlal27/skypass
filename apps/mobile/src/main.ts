import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((error) => {
  // Bootstrap failure happens before any error reporting exists; the console is the only sink.
  // eslint-disable-next-line no-console
  console.error('SkyPass failed to start', error);
});
