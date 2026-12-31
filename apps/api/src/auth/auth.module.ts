import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { CookieOptions } from 'express';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import type { ApiEnv } from '../config/env.js';
import { UsersModule } from '../users/users.module.js';
import { ACCESS_TOKEN_TTL_SECONDS, AccessTokenService } from './access-token.service.js';
import { AuthController, REFRESH_COOKIE_OPTIONS } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService, SETUP_TOKEN } from './auth.service.js';
import { RolesGuard } from './roles.guard.js';
import { SessionsService } from './sessions.service.js';

@Module({})
export class AuthModule {
  static forRoot(env: ApiEnv): DynamicModule {
    const cookieOptions: CookieOptions = {
      httpOnly: true,
      sameSite: 'strict',
      secure: env.WEB_ORIGIN.startsWith('https:'),
      // A interface chega em /api/auth e o Swagger em /auth, então o cookie vale para a raiz.
      path: '/',
    };
    return {
      module: AuthModule,
      imports: [
        UsersModule,
        JwtModule.register({
          secret: env.JWT_SECRET,
          signOptions: { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL_SECONDS },
          verifyOptions: { algorithms: ['HS256'] },
        }),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        SessionsService,
        AccessTokenService,
        { provide: SETUP_TOKEN, useValue: env.SETUP_TOKEN ?? null },
        { provide: REFRESH_COOKIE_OPTIONS, useValue: cookieOptions },
        // Guards globais, na ordem de execução.
        { provide: APP_GUARD, useClass: RateLimitGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    };
  }
}
