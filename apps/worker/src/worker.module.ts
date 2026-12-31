import { BullModule } from '@nestjs/bullmq';
import { type DynamicModule, Module } from '@nestjs/common';
import { createLoggerParams, InfrastructureModule } from '@nexoops/backend';
import { LoggerModule } from 'nestjs-pino';
import type { WorkerEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { HeartbeatModule } from './heartbeat/heartbeat.module.js';

@Module({})
export class WorkerModule {
  static forRoot(env: WorkerEnv): DynamicModule {
    return {
      module: WorkerModule,
      imports: [
        LoggerModule.forRoot(createLoggerParams('nexoops-worker', env)),
        InfrastructureModule.forRoot(env),
        BullModule.forRoot({
          // O BullMQ exige null: o worker espera o Redis voltar em vez de desistir.
          connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
          prefix: 'nexoops',
        }),
        HeartbeatModule,
        HealthModule,
      ],
    };
  }
}
