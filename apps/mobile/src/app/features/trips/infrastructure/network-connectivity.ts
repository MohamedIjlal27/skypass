import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';
import { Connectivity } from '../application/ports';

@Injectable()
export class NetworkConnectivity extends Connectivity {
  private readonly state = signal(true);
  readonly online = this.state.asReadonly();

  constructor() {
    super();
    void Network.getStatus().then((status) => this.state.set(status.connected));
    void Network.addListener('networkStatusChange', (status) => this.state.set(status.connected));
  }
}
