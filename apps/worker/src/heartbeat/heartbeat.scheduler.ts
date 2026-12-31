import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { HEARTBEAT_INTERVAL_MS, HEARTBEAT_JOB, SYSTEM_QUEUE } from './heartbeat.constants.js';

@Injectable()
export class HeartbeatScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(HeartbeatScheduler.name);

  constructor(@InjectQueue(SYSTEM_QUEUE) private readonly queue: Queue) {
    this.queue.on('error', (error) => {
      this.logger.error(`Fila "${SYSTEM_QUEUE}": ${error.message}`);
    });
  }

  /**
   * O upsert é idempotente: várias réplicas compartilham um único agendamento.
   * Não aguarda o Redis, para que o worker suba e informe a falha pelo readiness.
   */
  onApplicationBootstrap(): void {
    this.queue
      .upsertJobScheduler(
        HEARTBEAT_JOB,
        { every: HEARTBEAT_INTERVAL_MS },
        { name: HEARTBEAT_JOB, opts: { removeOnComplete: true, removeOnFail: 50 } },
      )
      .catch((error: unknown) => {
        this.logger.error(`Falha ao agendar o heartbeat: ${String(error)}`);
      });
  }
}
