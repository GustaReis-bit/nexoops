import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Conecta sob demanda, de modo que o processo sobe mesmo com o banco fora do ar
 * e o readiness informa o problema.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
  constructor(connectionString: string) {
    super({
      adapter: new PrismaPg({ connectionString, max: 10, connectionTimeoutMillis: 2_000 }),
    });
  }

  async ping(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
