import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { SYSTEM_QUEUE } from './heartbeat.constants.js';
import { HeartbeatProcessor } from './heartbeat.processor.js';
import { HeartbeatScheduler } from './heartbeat.scheduler.js';

@Module({
  imports: [BullModule.registerQueue({ name: SYSTEM_QUEUE })],
  providers: [HeartbeatScheduler, HeartbeatProcessor],
})
export class HeartbeatModule {}
