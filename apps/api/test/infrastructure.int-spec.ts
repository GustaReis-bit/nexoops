import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { parseEnv, PrismaService } from '@nexoops/backend';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { apiEnvSchema } from '../src/config/env.js';

describe('API com PostgreSQL e Redis reais', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `${randomUUID()}@example.com`;
  const user = { name: 'Teste', email, passwordHash: 'hash-de-teste' };

  beforeAll(async () => {
    const env = parseEnv(apiEnvSchema, {
      ...process.env,
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env)],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, env);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('fica pronta', async () => {
    const { body } = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(body).toMatchObject({ status: 'ok' });
  });

  it('cria usuário com o menor privilégio por padrão', async () => {
    const created = await prisma.user.create({ data: user });
    expect(created).toMatchObject({ role: 'VIEWER', status: 'ACTIVE' });
  });

  it('impede e-mail duplicado', async () => {
    await expect(prisma.user.create({ data: user })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('impede e-mail com maiúsculas', async () => {
    await expect(
      prisma.user.create({ data: { ...user, email: email.toUpperCase() } }),
    ).rejects.toThrow();
  });
});
