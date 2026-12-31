import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@nexoops/backend';
import type { ApiErrorResponse, AuthResponse, UserResponse, UserRole } from '@nexoops/shared';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { createIntegrationApp, SETUP_TOKEN } from './support/integration-app.js';

const PASSWORD = 'senha-de-teste-123';
const ADMIN = { name: 'Ada', email: 'ada@example.com', password: PASSWORD };

/** IP novo a cada chamada, para que só o teste de rate limiting esbarre no limite. */
const randomIp = () =>
  `2001:db8::${randomBytes(2).toString('hex')}:${randomBytes(2).toString('hex')}`;

interface Login {
  token: string;
  cookie: string;
  user: UserResponse;
}

function readLogin(response: Response): Login {
  const { accessToken, user } = response.body as AuthResponse;
  return { token: accessToken, cookie: readCookie(response), user };
}

function readCookie(response: Response): string {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.[0]?.split(';')[0] ?? '';
}

describe('Identidade e acesso', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Login;

  const send = (
    method: 'get' | 'post' | 'put' | 'patch',
    path: string,
    { token, cookie, body, ip = randomIp() }: Partial<Login> & { body?: object; ip?: string } = {},
  ) => {
    const call = request(app.getHttpServer())[method](path).set('x-forwarded-for', ip);
    if (token) void call.set('authorization', `Bearer ${token}`);
    if (cookie) void call.set('cookie', cookie);
    return call.send(body);
  };
  const login = async (email: string, password = PASSWORD) =>
    readLogin(await send('post', '/auth/login', { body: { email, password } }).expect(200));
  const createUser = async (email: string, role: UserRole = 'VIEWER') => {
    const body = { name: 'Pessoa', email, password: PASSWORD, role };
    const response = await send('post', '/users', { ...admin, body }).expect(201);
    return response.body as UserResponse;
  };
  const patchUser = (id: string, body: object, token = admin.token) =>
    send('patch', `/users/${id}`, { token, body });

  beforeAll(async () => {
    app = await createIntegrationApp();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('cadastro inicial', () => {
    it('exige o código de instalação', async () => {
      const { body } = await send('get', '/auth/setup').expect(200);
      expect(body).toEqual({ setupRequired: true });
      await send('post', '/auth/register', {
        body: { ...ADMIN, setupToken: 'codigo-errado' },
      }).expect(403);
    });

    it('cria um único administrador, mesmo com pedidos simultâneos', async () => {
      const responses = await Promise.all(
        ['ada@example.com', 'eva@example.com', 'iva@example.com'].map((email) =>
          send('post', '/auth/register', { body: { ...ADMIN, email, setupToken: SETUP_TOKEN } }),
        ),
      );
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
      expect(await prisma.user.count()).toBe(1);

      const created = responses.find(({ status }) => status === 201)!;
      expect(readLogin(created).user.role).toBe('ADMINISTRATOR');
      expect(created.text).not.toContain('argon2');
      await prisma.user.updateMany({ data: { email: ADMIN.email } });
      expect((await send('get', '/auth/setup')).body).toEqual({ setupRequired: false });
      admin = await login(ADMIN.email);
    });
  });

  describe('login', () => {
    it('guarda só hashes e protege o cookie', async () => {
      const response = await send('post', '/auth/login', {
        body: { email: ' ADA@example.com ', password: PASSWORD },
      }).expect(200);
      expect(response.headers['set-cookie']?.[0]).toMatch(/HttpOnly; Secure; SameSite=Strict/);
      expect(response.headers['cache-control']).toBe('no-store');

      const [id, secret] = readLogin(response).cookie.split('=')[1]!.split('.');
      const session = await prisma.refreshSession.findUniqueOrThrow({
        where: { id: id! },
        include: { user: true },
      });
      expect(session.tokenHash).not.toContain(secret!);
      expect(session.user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    });

    it('responde igual para senha errada, conta inexistente e conta desativada', async () => {
      const disabled = await createUser('desativada@example.com');
      await patchUser(disabled.id, { status: 'DISABLED' }).expect(200);

      const attempts = [
        { email: ADMIN.email, password: 'senha-errada-123' },
        { email: 'ninguem@example.com', password: PASSWORD },
        { email: disabled.email, password: PASSWORD },
      ];
      for (const body of attempts) {
        const response = await send('post', '/auth/login', { body }).expect(401);
        expect((response.body as ApiErrorResponse).message).toBe('E-mail ou senha inválidos.');
      }
    });

    it('limita as tentativas por IP', async () => {
      const ip = randomIp();
      const body = { email: ADMIN.email, password: 'senha-errada-123' };
      for (let i = 0; i < 10; i++) await send('post', '/auth/login', { ip, body }).expect(401);

      const blocked = await send('post', '/auth/login', { ip, body }).expect(429);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
      await send('post', '/auth/login', { body }).expect(401);
    });
  });

  describe('sessão', () => {
    const refresh = (cookie: string) => send('post', '/auth/refresh', { cookie });
    /** Simula o fim da tolerância para respostas perdidas. */
    const endGracePeriod = () =>
      prisma.refreshSession.updateMany({ data: { rotatedAt: new Date(Date.now() - 60_000) } });

    it('troca o refresh token e derruba a sessão se um antigo reaparece', async () => {
      const first = await login(ADMIN.email);
      const second = readLogin(await refresh(first.cookie).expect(200));
      expect(second.cookie).not.toBe(first.cookie);

      await endGracePeriod();
      await refresh(first.cookie).expect(401);
      await refresh(second.cookie).expect(401);
      await send('get', '/users/me', second).expect(401);
    });

    it('tolera repetir o token logo após a troca', async () => {
      const { cookie } = await login(ADMIN.email);
      await refresh(cookie).expect(200);
      const retried = readCookie(await refresh(cookie).expect(200));
      await endGracePeriod();
      await refresh(retried).expect(200);
    });

    it('não emite dois tokens válidos em trocas simultâneas', async () => {
      const { cookie } = await login(ADMIN.email);
      const responses = await Promise.all([refresh(cookie), refresh(cookie)]);
      expect(responses.map(({ status }) => status)).toEqual([200, 200]);

      const id = cookie.split('=')[1]!.split('.')[0]!;
      const { tokenHash } = await prisma.refreshSession.findUniqueOrThrow({ where: { id } });
      expect(tokenHash).toHaveLength(64);
      await endGracePeriod();
      const statuses: number[] = [];
      for (const response of responses) {
        statuses.push((await refresh(readCookie(response))).status);
      }
      expect(statuses.filter((status) => status === 200).length).toBeLessThanOrEqual(1);
    });

    it('recusa sessão vencida, cookie ausente e cookie malformado', async () => {
      const { cookie, token } = await login(ADMIN.email);
      const id = cookie.split('=')[1]!.split('.')[0]!;
      await prisma.refreshSession.update({ where: { id }, data: { expiresAt: new Date() } });
      await refresh(cookie).expect(401);
      await send('get', '/users/me', { token }).expect(401);
      await send('post', '/auth/refresh').expect(401);
      await refresh('nexoops_refresh=lixo').expect(401);
    });

    it('logout revoga só a sessão atual', async () => {
      const [current, other] = [await login(ADMIN.email), await login(ADMIN.email)];
      await send('post', '/auth/logout', current).expect(204);
      await send('get', '/users/me', current).expect(401);
      await refresh(current.cookie).expect(401);
      await send('get', '/users/me', other).expect(200);
    });

    it('recusa token ausente, adulterado, vencido ou com outra chave', async () => {
      const { token } = await login(ADMIN.email);
      const jwt = app.get(JwtService);
      const { sid } = jwt.decode<{ sid: string }>(token);
      const invalid = [
        undefined,
        `${token.slice(0, -4)}AAAA`,
        jwt.sign({ sid }, { expiresIn: -1 }),
        jwt.sign({ sid }, { secret: 'outra-chave-qualquer-com-32-caracteres' }),
      ];
      for (const candidate of invalid) {
        await send('get', '/users/me', { token: candidate }).expect(401);
      }
    });
  });

  describe('papéis', () => {
    it.each<UserRole>(['OPERATOR', 'VIEWER'])('%s não gerencia usuários', async (role) => {
      const email = `${role.toLowerCase()}@example.com`;
      const { id } = await createUser(email, role);
      const { token } = await login(email);
      const body = { name: 'X', email: 'x@example.com', password: PASSWORD, role };

      expect((await send('get', '/users/me', { token }).expect(200)).body).toMatchObject({ role });
      await send('get', '/users', { token }).expect(403);
      await send('post', '/users', { token, body }).expect(403);
      await patchUser(id, { role: 'ADMINISTRATOR' }, token).expect(403);
    });

    it('aplica novo papel e desativação às sessões já abertas', async () => {
      const { id } = await createUser('promovida@example.com');
      const { token, cookie } = await login('promovida@example.com');
      await patchUser(id, { role: 'ADMINISTRATOR' }).expect(200);
      await send('get', '/users', { token }).expect(200);

      await patchUser(id, { role: 'VIEWER', status: 'DISABLED' }).expect(200);
      await send('get', '/users/me', { token }).expect(401);
      await send('post', '/auth/refresh', { cookie }).expect(401);
      // Reativar não ressuscita as sessões antigas.
      await patchUser(id, { status: 'ACTIVE' }).expect(200);
      await send('get', '/users/me', { token }).expect(401);
    });

    it('mantém ao menos um administrador, mesmo em rebaixamentos simultâneos', async () => {
      const { id } = await createUser('segunda@example.com', 'ADMINISTRATOR');
      const second = await login('segunda@example.com');
      const responses = await Promise.all([
        patchUser(id, { role: 'VIEWER' }, admin.token),
        patchUser(admin.user.id, { status: 'DISABLED' }, second.token),
      ]);
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
      const administrators = { role: 'ADMINISTRATOR', status: 'ACTIVE' } as const;
      expect(await prisma.user.count({ where: administrators })).toBe(1);

      // Devolve o estado para os próximos testes.
      await prisma.user.update({ where: { id: admin.user.id }, data: { status: 'ACTIVE' } });
      admin = await login(ADMIN.email);
    });
  });

  describe('usuários', () => {
    it('lista com paginação e sem dados sensíveis', async () => {
      const response = await send('get', '/users?page=1&pageSize=2', admin).expect(200);
      const { items, total } = response.body as { items: UserResponse[]; total: number };
      expect(items).toHaveLength(2);
      expect(total).toBe(await prisma.user.count());
      expect(Object.keys(items[0]!).sort()).toEqual(
        ['createdAt', 'email', 'id', 'name', 'role', 'status'].sort(),
      );
      await send('get', '/users?pageSize=1000', admin).expect(400);
    });

    it('valida os dados e recusa e-mail repetido', async () => {
      const valid = { name: 'Ada', email: ADMIN.email, password: PASSWORD, role: 'VIEWER' };
      await send('post', '/users', { ...admin, body: valid }).expect(409);
      const invalid = [
        { ...valid, email: 'sem-arroba' },
        { ...valid, email: 'josé@example.com' },
        { ...valid, password: 'curta' },
        { ...valid, name: '   ' },
        { ...valid, name: 'nulo\u0000' },
        { ...valid, role: 'ROOT' },
        { ...valid, status: 'ACTIVE' },
      ];
      for (const body of invalid) await send('post', '/users', { ...admin, body }).expect(400);

      await patchUser(admin.user.id, { role: null }).expect(400);
      await patchUser('nao-e-uuid', { role: 'VIEWER' }).expect(400);
      await patchUser('00000000-0000-4000-8000-000000000000', { role: 'VIEWER' }).expect(404);
    });

    it('troca a senha, mantém a sessão atual e encerra as outras', async () => {
      const email = 'troca@example.com';
      await createUser(email);
      const [current, other] = [await login(email), await login(email)];
      const change = (currentPassword: string) =>
        send('put', '/users/me/password', {
          ...current,
          body: { currentPassword, newPassword: 'outra-senha-456' },
        });

      await change('senha-errada-123').expect(400);
      await change(PASSWORD).expect(204);
      await send('get', '/users/me', current).expect(200);
      await send('get', '/users/me', other).expect(401);
      await send('post', '/auth/login', { body: { email, password: PASSWORD } }).expect(401);
      await login(email, 'outra-senha-456');
    });
  });
});
