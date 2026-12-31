import { Module } from '@nestjs/common';
import { HealthService, PrismaService, RedisService } from '@nexoops/backend';
import { HealthController } from './health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: HealthService,
      inject: [PrismaService, RedisService],
      useFactory: (prisma: PrismaService, redis: RedisService) =>
        new HealthService('nexoops-api', {
          database: () => prisma.ping(),
          redis: () => redis.ping(),
        }),
    },
  ],
})
export class HealthModule {}
