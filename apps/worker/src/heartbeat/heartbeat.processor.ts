import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { RedisService } from '@nexoops/backend';
import type { Job } from 'bullmq';
import { HEARTBEAT_KEY, HEARTBEAT_TTL_MS, SYSTEM_QUEUE } from './heartbeat.constants.js';

/** Prova que o ciclo agendamento, fila e execução está funcionando. */
@Processor(SYSTEM_QUEUE)
export class HeartbeatProcessor extends WorkerHost {
  private readonly logger = new Logger(HeartbeatProcessor.name);

  constructor(private readonly redis: RedisService) {
    super();
  }

  async process(): Promise<void> {
    await this.redis.client.set(HEARTBEAT_KEY, new Date().toISOString(), 'PX', HEARTBEAT_TTL_MS);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    this.logger.error(`Job ${job?.name ?? '?'} (${job?.id ?? '?'}) falhou: ${error.message}`);
  }

  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Worker da fila "${SYSTEM_QUEUE}": ${error.message}`);
  }
}
