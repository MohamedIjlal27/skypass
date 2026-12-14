import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { createRemoteJWKSet } from 'jose';
import { loadAuthConfig } from './auth.config';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtVerifier } from './jwt-verifier';

@Module({
  providers: [
    {
      provide: JwtVerifier,
      useFactory: () => {
        const config = loadAuthConfig();
        return new JwtVerifier(
          createRemoteJWKSet(new URL(config.jwksUri)),
          config.issuer,
          config.audience,
        );
      },
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
