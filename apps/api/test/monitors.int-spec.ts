import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '@nexoops/backend';
import {
  type ApiErrorResponse,
  type AuthResponse,
  MONITOR_LIMITS,
  type MonitorResponse,
  type PaginatedResponse,
  type UserRole,
} from '@nexoops/shared';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/users/password.service.js';
import { createIntegrationApp, randomIp } from './support/integration-app.js';

const PASSWORD = 'senha-de-teste-123';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const VALID = {
  name: 'API de pagamentos',
  url: 'https://api.example.com/health',
  method: 'GET',
  intervalSeconds: 60,
  timeoutMs: 5_000,
  expectedStatuses: [204, 200],
};

describe('Monitores', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<UserRole, string>;
  const userIds = {} as Record<UserRole, string>;

  const send = (
    method: 'get' | 'post' | 'patch',
    path: string,
    body?: object,
    role: UserRole = 'OPERATOR',
  ) =>
    request(app.getHttpServer())
      [method](path)
      .set('authorization', `Bearer ${tokens[role]}`)
      .send(body);
  const create = async (overrides: object = {}) =>
    (await send('post', '/monitors', { ...VALID, ...overrides }).expect(201))
      .body as MonitorResponse;
  const list = async (query = '') =>
    (await send('get', `/monitors${query}`, undefined, 'VIEWER').expect(200))
      .body as PaginatedResponse<MonitorResponse>;
  const act = (id: string, action: 'pause' | 'resume' | 'archive') =>
    send('post', `/monitors/${id}/${action}`);

  beforeAll(async () => {
    app = await createIntegrationApp();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany();
    const passwordHash = await app.get(PasswordService).hash(PASSWORD);
    for (const role of ['ADMINISTRATOR', 'OPERATOR', 'VIEWER'] as const) {
      const email = `${role.toLowerCase()}@example.com`;
      const user = await prisma.user.create({ data: { name: role, email, passwordHash, role } });
      const { body } = await request(app.getHttpServer())
        .post('/auth/login')
        .set('x-forwarded-for', randomIp())
        .send({ email, password: PASSWORD })
        .expect(200);
      tokens[role] = (body as AuthResponse).accessToken;
      userIds[role] = user.id;
    }
  });

  beforeEach(async () => {
    await prisma.monitor.deleteMany();
  });

  afterAll(async () => {
    await prisma.monitor.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('criação', () => {
    it('guarda a configuração e começa sem estado conhecido', async () => {
      const monitor = await create({ description: '  ', url: 'HTTPS://API.example.com/health#x' });
      expect(monitor).toMatchObject({
        ...VALID,
        description: null,
        expectedStatuses: [200, 204],
        expectedText: null,
        headerNames: [],
        isActive: true,
        currentState: 'UNKNOWN',
        createdBy: { id: userIds.OPERATOR, name: 'OPERATOR' },
        archivedAt: null,
      });
      const { body } = await send('get', `/monitors/${monitor.id}`, undefined, 'VIEWER');
      expect(body).toEqual(monitor);
    });

    it('pode começar pausado', async () => {
      expect(await create({ isActive: false })).toMatchObject({
        isActive: false,
        currentState: 'PAUSED',
      });
    });

    it.each<[string, object, string]>([
      ['URL interna', { url: 'http://169.254.169.254/' }, 'endereço público'],
      ['URL de serviço do Compose', { url: 'http://redis:6379' }, 'endereço público'],
      ['esquema diferente de HTTP', { url: 'file:///etc/passwd' }, 'http://'],
      ['URL que não é texto', { url: ['https://example.com'] }, 'URL'],
      ['URL que só estoura codificada', { url: `https://example.com/${'é'.repeat(400)}` }, '2048'],
      ['método com corpo', { method: 'POST' }, 'GET ou HEAD'],
      ['intervalo curto', { intervalSeconds: 59 }, 'de 60 a 86400'],
      ['intervalo fracionado', { intervalSeconds: 60.5 }, 'inteiro'],
      ['timeout longo', { timeoutMs: 30_001 }, 'de 1000 a 30000'],
      ['nenhum status', { expectedStatuses: [] }, 'ao menos um'],
      ['status inexistente', { expectedStatuses: [200, 99] }, 'de 200 a 599'],
      ['status repetido', { expectedStatuses: [200, 200] }, 'repetidos'],
      ['texto esperado com HEAD', { method: 'HEAD', expectedText: 'ok' }, 'exige GET'],
      ['byte nulo na descrição', { description: 'a\0b' }, 'caracteres inválidos'],
      ['nome nulo', { name: null }, 'nome'],
      ['header de credencial', { headers: [{ name: 'Authorization', value: 'x' }] }, 'credencia'],
      ['header novo sem valor', { headers: [{ name: 'X-A' }] }, 'valor do header X-A'],
      ['campo desconhecido', { currentState: 'UP' }, 'currentState'],
    ])('recusa %s', async (_, overrides, expected) => {
      const response = await send('post', '/monitors', { ...VALID, ...overrides }).expect(400);
      const { message, details = [] } = response.body as ApiErrorResponse;
      expect([message, ...details].join(' ')).toContain(expected);
      expect(await prisma.monitor.count()).toBe(0);
    });

    it('respeita o limite total mesmo com pedidos simultâneos, sem contar arquivados', async () => {
      const row = {
        name: 'Existente',
        url: VALID.url,
        intervalSeconds: 60,
        timeoutMs: 5_000,
        expectedStatuses: [200],
        createdById: userIds.OPERATOR,
      };
      const archived = {
        ...row,
        isActive: false,
        currentState: 'PAUSED' as const,
        archivedAt: new Date(),
      };
      await prisma.monitor.createMany({
        data: [archived, ...Array.from({ length: MONITOR_LIMITS.total - 1 }, () => row)],
      });
      const responses = await Promise.all([1, 2, 3].map(() => send('post', '/monitors', VALID)));
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    });
  });

  describe('headers', () => {
    it('nunca devolve os valores e mantém os salvos na edição', async () => {
      const headers = [
        { name: 'Accept', value: 'valor-um' },
        { name: 'X-Client', value: 'valor-dois' },
      ];
      const created = await send('post', '/monitors', { ...VALID, headers }).expect(201);
      const { id, headerNames } = created.body as MonitorResponse;
      expect(headerNames).toEqual(['Accept', 'X-Client']);

      const edited = await send('patch', `/monitors/${id}`, {
        headers: [{ name: 'Accept' }, { name: 'X-Novo', value: 'valor-tres' }],
      }).expect(200);
      const read = await send('get', `/monitors/${id}`).expect(200);
      const listed = await send('get', '/monitors').expect(200);
      for (const { text } of [created, edited, read, listed]) expect(text).not.toContain('valor-');

      const stored = await prisma.monitor.findUniqueOrThrow({ where: { id } });
      expect(stored.headers).toEqual([
        { name: 'Accept', value: 'valor-um' },
        { name: 'X-Novo', value: 'valor-tres' },
      ]);
    });
  });

  describe('edição', () => {
    it('muda só o que foi enviado e valida a combinação com o que já existe', async () => {
      const { id } = await create({ expectedText: 'ok' });
      const { body } = await send('patch', `/monitors/${id}`, { name: 'Novo nome' }).expect(200);
      expect(body).toMatchObject({ name: 'Novo nome', url: VALID.url, expectedText: 'ok' });

      await send('patch', `/monitors/${id}`, { method: 'HEAD' }).expect(400);
      await send('patch', `/monitors/${id}`, { method: 'HEAD', expectedText: null }).expect(200);
      await send('patch', `/monitors/${id}`, { name: null }).expect(400);
      await send('patch', `/monitors/${id}`, { isActive: false }).expect(400);
      await send('patch', `/monitors/${UNKNOWN_ID}`, { name: 'X' }).expect(404);
      await send('patch', '/monitors/nao-e-uuid', { name: 'X' }).expect(400);
    });

    it('descarta o estado só quando muda o que é verificado', async () => {
      const { id } = await create();
      await prisma.monitor.update({ where: { id }, data: { currentState: 'UP' } });
      const edit = async (body: object) =>
        (await send('patch', `/monitors/${id}`, body).expect(200)).body as MonitorResponse;

      const same = { ...VALID, name: 'Outro', intervalSeconds: 120, headers: [] };
      expect(await edit(same)).toMatchObject({ currentState: 'UP' });
      expect(await edit({ url: 'https://example.org' })).toMatchObject({ currentState: 'UNKNOWN' });

      await act(id, 'pause').expect(200);
      expect(await edit({ url: 'https://example.net' })).toMatchObject({ currentState: 'PAUSED' });
    });
  });

  describe('ciclo de vida', () => {
    it('pausa e retoma, sem efeito ao repetir', async () => {
      const { id } = await create();
      for (let i = 0; i < 2; i++) {
        const { body } = await act(id, 'pause').expect(200);
        expect(body).toMatchObject({ isActive: false, currentState: 'PAUSED' });
      }
      expect((await act(id, 'resume').expect(200)).body).toMatchObject({
        isActive: true,
        currentState: 'UNKNOWN',
      });
      await prisma.monitor.update({ where: { id }, data: { currentState: 'UP' } });
      expect((await act(id, 'resume').expect(200)).body).toMatchObject({ currentState: 'UP' });
      await act(UNKNOWN_ID, 'pause').expect(404);
    });

    it('arquiva em definitivo, sem excluir', async () => {
      const { id } = await create();
      const { body } = await act(id, 'archive').expect(200);
      expect(body).toMatchObject({ isActive: false, archivedAt: expect.any(String) });

      for (const action of ['pause', 'resume', 'archive'] as const) {
        await act(id, action).expect(409);
      }
      await send('patch', `/monitors/${id}`, { name: 'X' }).expect(409);
      await send('get', `/monitors/${id}`).expect(200);
      expect((await list()).total).toBe(0);
      expect((await list('?archived=true')).items.map((monitor) => monitor.id)).toEqual([id]);
    });
  });

  it('lista com busca, estado e paginação', async () => {
    await create({ name: 'Beta', url: 'https://beta.example.com/' });
    await create({ name: 'alfa', isActive: false });
    await create({ name: 'Gama' });

    const names = async (query: string) => (await list(query)).items.map(({ name }) => name);
    expect(await names('?search=BETA.example')).toEqual(['Beta']);
    expect(await names('?search=ALF')).toEqual(['alfa']);
    expect(await names('?state=PAUSED')).toEqual(['alfa']);
    expect(await list('?pageSize=2&page=2')).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    for (const query of ['?state=OK', '?archived=talvez', '?pageSize=101', '?search=a%00']) {
      await send('get', `/monitors${query}`).expect(400);
    }
  });

  describe('papéis', () => {
    it('leitor consulta, mas não altera', async () => {
      const { id } = await create();
      await send('get', `/monitors/${id}`, undefined, 'VIEWER').expect(200);
      await send('post', '/monitors', VALID, 'VIEWER').expect(403);
      await send('patch', `/monitors/${id}`, { name: 'X' }, 'VIEWER').expect(403);
      for (const action of ['pause', 'resume', 'archive']) {
        await send('post', `/monitors/${id}/${action}`, undefined, 'VIEWER').expect(403);
      }
    });

    it('administrador também gerencia, e sem login nada responde', async () => {
      const { body } = await send('post', '/monitors', VALID, 'ADMINISTRATOR').expect(201);
      const { id } = body as MonitorResponse;
      await send('post', `/monitors/${id}/pause`, undefined, 'ADMINISTRATOR').expect(200);
      await request(app.getHttpServer()).get('/monitors').expect(401);
    });
  });

  it('o banco recusa combinações incoerentes', async () => {
    const { id } = await create();
    const invalid = [
      { isActive: false },
      { currentState: 'PAUSED' as const },
      { archivedAt: new Date() },
      { method: 'HEAD' as const, expectedText: 'ok' },
      { timeoutMs: 60_000 },
      { expectedStatuses: [] },
    ];
    for (const data of invalid) {
      await expect(prisma.monitor.update({ where: { id }, data })).rejects.toThrow('monitors_');
    }
  });
});
