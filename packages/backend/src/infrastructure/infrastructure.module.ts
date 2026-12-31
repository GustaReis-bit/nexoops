import { type DynamicModule, Global, Module } from '@nestjs/common';
import type { BaseEnv } from '../config/env.js';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({})
export class InfrastructureModule {
  static forRoot(env: Pick<BaseEnv, 'DATABASE_URL' | 'REDIS_URL'>): DynamicModule {
    return {
      module: InfrastructureModule,
      providers: [
        { provide: PrismaService, useFactory: () => new PrismaService(env.DATABASE_URL) },
        { provide: RedisService, useFactory: () => new RedisService(env.REDIS_URL) },
      ],
      exports: [PrismaService, RedisService],
    };
  }
}
