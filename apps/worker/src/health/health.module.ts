import { Module } from '@nestjs/common';
import { HealthService, PrismaService, RedisService } from '@nexoops/backend';
import { HEARTBEAT_KEY } from '../heartbeat/heartbeat.constants.js';
import { HealthController } from './health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: HealthService,
      inject: [PrismaService, RedisService],
      useFactory: (prisma: PrismaService, redis: RedisService) =>
        new HealthService('nexoops-worker', {
          database: () => prisma.ping(),
          redis: () => redis.ping(),
          queue: async () => {
            if (!(await redis.client.exists(HEARTBEAT_KEY))) {
              throw new Error('nenhum heartbeat processado recentemente');
            }
          },
        }),
    },
  ],
})
export class HealthModule {}
