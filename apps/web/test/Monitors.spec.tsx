import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import type { MonitorResponse } from '@nexoops/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { auth, calls, cleanupApp, fill, mockApi, renderApp } from './support/app.js';

const monitor = (overrides: Partial<MonitorResponse> = {}): MonitorResponse => ({
  id: 'm1',
  name: 'API de pagamentos',
  description: null,
  url: 'https://api.example.com/health',
  method: 'GET',
  intervalSeconds: 60,
  timeoutMs: 5000,
  expectedStatuses: [200, 204],
  expectedText: 'ok',
  headerNames: ['Accept', 'X-Client'],
  isActive: true,
  currentState: 'UNKNOWN',
  createdBy: { id: '1', name: 'Ada' },
  archivedAt: null,
  createdAt: '2027-01-01T12:00:00.000Z',
  updatedAt: '2027-01-01T12:00:00.000Z',
  ...overrides,
});
const LIST = 'GET /api/monitors?page=1&pageSize=20';
const page = (...items: MonitorResponse[]) => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 20,
});
const sentBody = (route: string) =>
  JSON.parse(calls(route)[0]![1]!.body as string) as Record<string, unknown>;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Monitores', () => {
  let routes: ReturnType<typeof mockApi>;

  beforeEach(() => {
    routes = mockApi({
      'POST /api/auth/refresh': () => [200, auth('OPERATOR')],
      [LIST]: () => [200, page(monitor())],
      'GET /api/monitors/m1': () => [200, monitor()],
    });
  });

  afterEach(cleanupApp);

  it('lista com o estado em texto e filtra pelo endereço da página', async () => {
    routes['GET /api/monitors?page=1&pageSize=20&search=pag&state=PAUSED'] = () => [
      200,
      page(monitor({ name: 'Pagamentos antigos', isActive: false, currentState: 'PAUSED' })),
    ];
    renderApp('/monitores');
    expect((await screen.findByRole('row', { name: /API de pagamentos/ })).textContent).toContain(
      'Sem dados',
    );

    fill('Nome ou URL', ' pag ');
    fill('Estado', 'PAUSED');
    click('Filtrar');
    expect((await screen.findByRole('row', { name: /antigos/ })).textContent).toContain('Pausado');
    expect(screen.getByLabelText<HTMLInputElement>('Nome ou URL').value).toBe('pag');
  });

  it('distingue lista vazia de filtro sem resultado e mostra erro', async () => {
    routes[LIST] = () => [200, page()];
    renderApp('/monitores');
    await screen.findByText('Nenhum monitor cadastrado ainda.');

    routes['GET /api/monitors?page=1&pageSize=20&archived=true'] = () => [200, page()];
    fill('Situação', 'sim');
    click('Filtrar');
    await screen.findByText('Nenhum monitor encontrado com estes filtros.');

    routes['GET /api/monitors?page=1&pageSize=20&search=x&archived=true'] = () => [
      500,
      { message: 'Erro interno.' },
    ];
    fill('Nome ou URL', 'x');
    click('Filtrar');
    expect((await screen.findByRole('alert')).textContent).toBe('Erro interno.');
  });

  it('cadastra, mostrando antes os problemas apontados pela API', async () => {
    routes['POST /api/monitors'] = () => [
      400,
      { message: 'Os dados enviados são inválidos.', details: ['A URL deve ser pública.'] },
    ];
    renderApp('/monitores');
    fireEvent.click(await screen.findByRole('link', { name: 'Novo monitor' }));
    fill('Nome', 'API de pagamentos');
    fill('URL', 'https://api.example.com/health');
    fill('Status esperados', '200, 204');
    click('Adicionar header');
    fill('Nome do header 1', 'Accept');
    fill('Valor do header 1', 'application/json');
    click('Cadastrar');
    expect((await screen.findByRole('alert')).textContent).toContain('A URL deve ser pública.');

    routes['POST /api/monitors'] = () => [201, monitor()];
    click('Cadastrar');
    await screen.findByRole('heading', { name: 'API de pagamentos' });
    expect(sentBody('POST /api/monitors')).toEqual({
      name: 'API de pagamentos',
      description: null,
      url: 'https://api.example.com/health',
      method: 'GET',
      intervalSeconds: 60,
      timeoutMs: 10_000,
      expectedStatuses: [200, 204],
      expectedText: null,
      headers: [{ name: 'Accept', value: 'application/json' }],
      isActive: true,
    });
  });

  it('edita mantendo headers salvos e limpa o texto esperado ao trocar para HEAD', async () => {
    routes['PATCH /api/monitors/m1'] = () => [200, monitor({ method: 'HEAD' })];
    renderApp('/monitores/m1/editar');
    fireEvent.change(await screen.findByLabelText('Método'), { target: { value: 'HEAD' } });
    expect(screen.getByLabelText<HTMLInputElement>('Texto esperado (opcional)').disabled).toBe(
      true,
    );
    click('Remover header 1');
    click('Salvar');
    await waitFor(() => expect(calls('PATCH /api/monitors/m1')).toHaveLength(1));

    const body = sentBody('PATCH /api/monitors/m1');
    expect(body).toMatchObject({
      method: 'HEAD',
      expectedText: null,
      headers: [{ name: 'X-Client' }],
    });
    expect(body).not.toHaveProperty('isActive');
  });

  it('pausa e só arquiva depois de confirmar', async () => {
    let current = monitor();
    routes['GET /api/monitors/m1'] = () => [200, current];
    routes['POST /api/monitors/m1/pause'] = () => {
      current = monitor({ isActive: false, currentState: 'PAUSED' });
      return [200, current];
    };
    routes['POST /api/monitors/m1/archive'] = () => {
      current = { ...current, archivedAt: '2027-01-02T12:00:00.000Z' };
      return [200, current];
    };
    renderApp('/monitores/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Pausar' }));
    await screen.findByRole('button', { name: 'Retomar' });

    click('Arquivar');
    expect(calls('POST /api/monitors/m1/archive')).toHaveLength(0);
    click('Arquivar em definitivo');
    await waitFor(() => expect(screen.queryByRole('button', { name: /Arquivar/ })).toBeNull());
    expect(screen.queryByRole('link', { name: 'Editar' })).toBeNull();
    expect(screen.getAllByText('Arquivado').length).toBeGreaterThan(0);
  });

  it('leitor consulta sem ver ações nem abrir o formulário', async () => {
    routes['POST /api/auth/refresh'] = () => [200, auth('VIEWER')];
    renderApp('/monitores/m1');
    await screen.findByText('https://api.example.com/health');
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Todos os monitores' }));
    await screen.findByRole('link', { name: 'API de pagamentos' });
    expect(screen.queryByRole('link', { name: 'Novo monitor' })).toBeNull();
    cleanupApp();

    renderApp('/monitores/novo');
    await screen.findByRole('heading', { name: 'Acesso restrito' });
  });
});
