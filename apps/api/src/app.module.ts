import { type DynamicModule, Module } from '@nestjs/common';
import { createLoggerParams, InfrastructureModule } from '@nexoops/backend';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module.js';
import type { ApiEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { MonitorsModule } from './monitors/monitors.module.js';

@Module({})
export class AppModule {
  static forRoot(env: ApiEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot(createLoggerParams('nexoops-api', env)),
        InfrastructureModule.forRoot(env),
        AuthModule.forRoot(env),
        MonitorsModule,
        HealthModule,
      ],
    };
  }
}
