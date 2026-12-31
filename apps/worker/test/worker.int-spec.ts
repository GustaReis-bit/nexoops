import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HealthService, parseEnv, RedisService } from '@nexoops/backend';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { workerEnvSchema } from '../src/config/env.js';
import { HEARTBEAT_INTERVAL_MS, HEARTBEAT_KEY } from '../src/heartbeat/heartbeat.constants.js';
import { WorkerModule } from '../src/worker.module.js';

describe('Worker com PostgreSQL e Redis reais', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const env = parseEnv(workerEnvSchema, {
      ...process.env,
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [WorkerModule.forRoot(env)],
    }).compile();
    app = moduleRef.createNestApplication();
  });

  afterAll(async () => {
    await app.close();
  });

  it(
    'processa o heartbeat pela fila e só então fica pronto',
    async () => {
      const redis = app.get(RedisService);
      await redis.client.del(HEARTBEAT_KEY);
      // Antes do init nada consome a fila, então a checagem não disputa com o primeiro job.
      const before = await app.get(HealthService).ready();
      expect(before.checks['queue']?.status).toBe('down');

      await app.init();

      const deadline = Date.now() + HEARTBEAT_INTERVAL_MS + 5_000;
      while (!(await redis.client.exists(HEARTBEAT_KEY)) && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      const { body } = await request(app.getHttpServer()).get('/health/ready').expect(200);
      expect(body).toMatchObject({ checks: { queue: { status: 'up' } } });
    },
    HEARTBEAT_INTERVAL_MS + 10_000,
  );
});
