import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Body, Controller, Get, type INestApplication, Module, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { parseEnv, PrismaService, RedisService } from '@nexoops/backend';
import { IsInt, Min } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { Public } from '../src/auth/auth.decorators.js';
import { apiEnvSchema } from '../src/config/env.js';

class SampleDto {
  @IsInt()
  @Min(1)
  amount!: number;
}

@Public(true)
@Controller('sample')
class SampleController {
  @Post()
  create(@Body() dto: SampleDto): SampleDto {
    return dto;
  }

  @Get('boom')
  boom(): never {
    throw new Error('segredo interno');
  }
}

@Module({ controllers: [SampleController] })
class SampleModule {}

const env = parseEnv(apiEnvSchema, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL: 'postgresql://unused:unused@localhost:1/unused',
  REDIS_URL: 'redis://localhost:1',
  WEB_ORIGIN: 'https://painel.example.com',
  JWT_SECRET: 'segredo-usado-somente-nos-testes-1234',
});

describe('API (dependências simuladas)', () => {
  const pingDatabase = jest.fn<() => Promise<void>>();
  const pingRedis = jest.fn<() => Promise<void>>();
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env), SampleModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ ping: pingDatabase })
      .overrideProvider(RedisService)
      .useValue({ ping: pingRedis })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, env);
    await app.init();
  });

  beforeEach(() => {
    pingDatabase.mockResolvedValue();
    pingRedis.mockResolvedValue();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health/live responde mesmo com o banco fora do ar', async () => {
    pingDatabase.mockRejectedValue(new Error('down'));
    await request(app.getHttpServer()).get('/health/live').expect(200);
  });

  it('GET /health/ready responde 200 com tudo no ar', async () => {
    const { body } = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(body).toMatchObject({
      status: 'ok',
      checks: { database: { status: 'up' }, redis: { status: 'up' } },
    });
  });

  it('GET /health/ready responde 503 e aponta a dependência com falha', async () => {
    pingRedis.mockRejectedValue(new Error('down'));
    const { body } = await request(app.getHttpServer()).get('/health/ready').expect(503);
    expect(body).toMatchObject({
      status: 'unavailable',
      checks: { database: { status: 'up' }, redis: { status: 'down' } },
    });
  });

  it('devolve o mesmo request ID no header e no corpo do erro', async () => {
    const response = await request(app.getHttpServer())
      .get('/nao-existe')
      .set('x-request-id', 'teste-12345678')
      .expect(404);
    expect(response.headers['x-request-id']).toBe('teste-12345678');
    expect(response.body).toMatchObject({ statusCode: 404, requestId: 'teste-12345678' });
  });

  it('rejeita campos inválidos e desconhecidos com detalhes', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/sample')
      .send({ amount: 0, role: 'ADMINISTRATOR' })
      .expect(400);
    expect(body).toMatchObject({
      error: 'Bad Request',
      message: 'Os dados enviados são inválidos.',
    });
    expect((body as { details: string[] }).details).toHaveLength(2);
  });

  it('responde 400 para JSON malformado', async () => {
    await request(app.getHttpServer())
      .post('/sample')
      .set('content-type', 'application/json')
      .send('{"amount":')
      .expect(400);
  });

  it('não expõe a mensagem de erros inesperados', async () => {
    const { text } = await request(app.getHttpServer()).get('/sample/boom').expect(500);
    expect(text).not.toContain('segredo interno');
  });

  it('CORS libera só a origem configurada', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/live')
      .set('origin', 'https://malicioso.example.com');
    expect(response.headers['access-control-allow-origin']).toBe('https://painel.example.com');
  });

  it('publica o contrato OpenAPI', async () => {
    const { body } = await request(app.getHttpServer()).get('/docs/openapi.json').expect(200);
    expect(Object.keys((body as { paths: object }).paths)).toEqual(
      expect.arrayContaining(['/health/live', '/health/ready']),
    );
  });
});
