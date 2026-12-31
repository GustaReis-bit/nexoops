import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { parseEnv } from '@nexoops/backend';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { apiEnvSchema } from '../../src/config/env.js';

export const SETUP_TOKEN = 'codigo-usado-nos-testes';

/** API completa, ligada ao PostgreSQL e ao Redis reais. */
export async function createIntegrationApp(): Promise<INestApplication<App>> {
  const env = parseEnv(apiEnvSchema, {
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    WEB_ORIGIN: 'https://painel.example.com',
    JWT_SECRET: 'segredo-usado-somente-nos-testes-1234',
    SETUP_TOKEN,
    // Permite simular clientes com IPs diferentes pelo X-Forwarded-For.
    TRUST_PROXY_HOPS: '1',
  });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app, env);
  await app.init();
  return app;
}
