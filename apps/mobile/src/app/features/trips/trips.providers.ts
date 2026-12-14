import {
  type EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  Connectivity,
  FlightStream,
  ScreenBoost,
  TripsGateway,
  TripStore,
} from './application/ports';
import { TripsStore } from './application/trips.store';
import { CapacitorSqlDb } from './infrastructure/capacitor-sql-db';
import { HttpTripsGateway } from './infrastructure/http-trips-gateway';
import { MemoryTripStore } from './application/memory-trip-store';
import { NetworkConnectivity } from './infrastructure/network-connectivity';
import { DeviceScreenBoost } from './infrastructure/screen-brightness';
import { SseFlightStream } from './infrastructure/sse-flight-stream';
import { SqlTripStore } from './infrastructure/sql-trip-store';

/** Native builds keep trips in an encrypted database; the browser build is development-only and keeps them in memory. */
export const provideTrips = (): EnvironmentProviders =>
  makeEnvironmentProviders([
    {
      provide: TripStore,
      useFactory: () =>
        Capacitor.isNativePlatform()
          ? new SqlTripStore(new CapacitorSqlDb())
          : new MemoryTripStore(),
    },
    { provide: TripsGateway, useClass: HttpTripsGateway },
    { provide: FlightStream, useClass: SseFlightStream },
    { provide: Connectivity, useClass: NetworkConnectivity },
    { provide: ScreenBoost, useClass: DeviceScreenBoost },
    // Created at startup so local data is wiped on sign-out even if no trips screen was ever opened.
    provideAppInitializer(() => void inject(TripsStore)),
  ]);
