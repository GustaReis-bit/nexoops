import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { AuthResponse, UserResponse, UserRole } from '@nexoops/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setAccessToken } from '../src/api/client.js';
import { App } from '../src/App.js';
import { SessionProvider } from '../src/auth/SessionProvider.js';

const person = (id: string, name: string, role: UserRole): UserResponse => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  role,
  status: 'ACTIVE',
  createdAt: '2026-12-31T12:00:00.000Z',
});
const auth = (role: UserRole, accessToken = 'token-1'): AuthResponse => ({
  accessToken,
  expiresIn: 900,
  user: person('1', 'Ada', role),
});

type Handler = (init: RequestInit) => [status: number, body?: unknown];
/** Respostas da API simulada, por "MÉTODO /rota". */
let routes: Record<string, Handler>;
const fetchMock = jest.fn<typeof fetch>();
globalThis.fetch = fetchMock;

const calls = (route: string) =>
  fetchMock.mock.calls.filter(([url, init]) => `${init?.method} ${url as string}` === route);

let client: QueryClient;
function renderApp(path: string) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Acesso', () => {
  beforeEach(() => {
    routes = {
      'POST /api/auth/refresh': () => [401, { message: 'Sessão expirada.' }],
      'GET /api/auth/setup': () => [200, { setupRequired: false }],
      'GET /api/users?page=1&pageSize=20': () => [
        200,
        {
          items: [person('1', 'Ada', 'ADMINISTRATOR'), person('2', 'Bia', 'VIEWER')],
          total: 2,
          page: 1,
          pageSize: 20,
        },
      ],
    };
    fetchMock.mockImplementation((url, init) => {
      const [status, body] = routes[`${init?.method} ${url as string}`]?.(init ?? {}) ?? [404];
      return Promise.resolve({
        status,
        ok: status < 400,
        json: () => Promise.resolve(body),
      } as Response);
    });
  });

  afterEach(() => {
    cleanup();
    client.clear();
    setAccessToken(null);
  });

  it('leva ao login, mostra o erro e volta à tela pedida depois de entrar', async () => {
    routes['POST /api/auth/login'] = ({ body }) =>
      (body as string).includes('certa')
        ? [200, auth('ADMINISTRATOR')]
        : [401, { message: 'E-mail ou senha inválidos.' }];
    renderApp('/usuarios');
    await screen.findByRole('heading', { name: 'Entrar' });
    fill('E-mail', 'ada@example.com');
    fill('Senha', 'errada');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha inválidos.');

    fill('Senha', 'certa');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('heading', { name: 'Usuários' });
  });

  it('oferece o cadastro inicial só quando não há usuários', async () => {
    routes['GET /api/auth/setup'] = () => [200, { setupRequired: true }];
    renderApp('/entrar');
    fireEvent.click(await screen.findByRole('link', { name: 'Criar o administrador' }));
    expect(screen.getByLabelText('Código de instalação')).toBeTruthy();
  });

  it('não trata falha da API como sessão encerrada', async () => {
    routes['POST /api/auth/refresh'] = () => [503, { message: 'Erro interno.' }];
    renderApp('/perfil');
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    routes['POST /api/auth/refresh'] = () => [200, auth('VIEWER')];
    fireEvent.click(retry);
    await screen.findByRole('heading', { name: 'Perfil' });
  });

  it('esconde a gestão de usuários de quem não é administrador', async () => {
    routes['POST /api/auth/refresh'] = () => [200, auth('OPERATOR')];
    renderApp('/usuarios');
    await screen.findByRole('heading', { name: 'Acesso restrito' });
    expect(screen.queryByRole('link', { name: 'Usuários' })).toBeNull();
    expect(calls('GET /api/users?page=1&pageSize=20')).toHaveLength(0);
  });

  it('renova o token vencido uma vez e repete a requisição', async () => {
    routes['POST /api/auth/refresh'] = () => [
      200,
      auth('ADMINISTRATOR', `token-${calls('POST /api/auth/refresh').length}`),
    ];
    const list = routes['GET /api/users?page=1&pageSize=20']!;
    routes['GET /api/users?page=1&pageSize=20'] = (init) =>
      (init.headers as Record<string, string>).authorization === 'Bearer token-1'
        ? [401, { message: 'Autenticação necessária.' }]
        : list(init);
    renderApp('/usuarios');
    await screen.findByText('bia@example.com');
    expect(calls('POST /api/auth/refresh')).toHaveLength(2);
  });

  it('altera o papel de outro usuário, mas não oferece controles para si', async () => {
    routes['POST /api/auth/refresh'] = () => [200, auth('ADMINISTRATOR')];
    routes['PATCH /api/users/2'] = () => [200, person('2', 'Bia', 'OPERATOR')];
    renderApp('/usuarios');
    const own = await screen.findByRole('row', { name: /Ada/ });
    expect(within(own).queryByRole('combobox')).toBeNull();
    expect(within(own).queryByRole('button')).toBeNull();

    fireEvent.change(screen.getByLabelText('Papel de Bia'), { target: { value: 'OPERATOR' } });
    await waitFor(() => expect(calls('PATCH /api/users/2')).toHaveLength(1));
    expect(calls('PATCH /api/users/2')[0]![1]!.body).toBe('{"role":"OPERATOR"}');
  });

  it('sai e volta ao login', async () => {
    routes['POST /api/auth/refresh'] = () => [200, auth('VIEWER')];
    routes['POST /api/auth/logout'] = () => [204];
    renderApp('/perfil');
    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));
    await screen.findByRole('heading', { name: 'Entrar' });
    expect(calls('POST /api/auth/logout')).toHaveLength(1);
  });
});
