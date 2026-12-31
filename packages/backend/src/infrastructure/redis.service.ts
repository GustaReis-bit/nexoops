import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';

/** Conexão Redis de uso geral. O BullMQ mantém as próprias conexões. */
@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  readonly client: Redis;

  constructor(url: string) {
    // Com o Redis fora do ar, os comandos falham após uma nova tentativa em vez de esperar sem fim.
    this.client = new Redis(url, { connectTimeout: 2_000, maxRetriesPerRequest: 1 });

    let failing = false;
    this.client.on('error', (error: Error) => {
      if (!failing) this.logger.error(`Conexão com o Redis falhou: ${error.message}`);
      failing = true;
    });
    this.client.on('ready', () => {
      if (failing) this.logger.log('Conexão com o Redis restabelecida');
      failing = false;
    });
  }

  async ping(): Promise<void> {
    await this.client.ping();
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }
}
