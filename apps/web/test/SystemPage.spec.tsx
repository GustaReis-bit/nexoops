import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { ReadinessResponse } from '@nexoops/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SystemPage } from '../src/pages/SystemPage.js';

const readiness = (redis: 'up' | 'down'): ReadinessResponse => ({
  status: redis === 'up' ? 'ok' : 'unavailable',
  service: 'nexoops-api',
  timestamp: '2026-12-31T12:00:00.000Z',
  checks: { database: { status: 'up', latencyMs: 4 }, redis: { status: redis, latencyMs: 2 } },
});

const respond = (body: unknown, status = 200) =>
  Promise.resolve({ status, json: () => Promise.resolve(body) } as Response);

const fetchMock = jest.fn<typeof fetch>();
globalThis.fetch = fetchMock;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SystemPage />
    </QueryClientProvider>,
  );
  return client;
}

describe('SystemPage', () => {
  let client: QueryClient | undefined;
  afterEach(() => {
    cleanup();
    client?.clear();
  });

  it('mostra o carregamento e depois as dependências', async () => {
    fetchMock.mockImplementation(() => respond(readiness('up')));
    client = renderPage();
    expect(screen.getByRole('status').textContent).toContain('Consultando');
    const row = await screen.findByRole('row', { name: /PostgreSQL/ });
    expect(within(row).getByText('Disponível')).toBeTruthy();
    expect(within(row).getByText('4 ms')).toBeTruthy();
  });

  it('trata 503 como resultado e indica a dependência fora do ar', async () => {
    fetchMock.mockImplementation(() => respond(readiness('down'), 503));
    client = renderPage();
    const row = await screen.findByRole('row', { name: /Redis/ });
    expect(within(row).getByText('Indisponível')).toBeTruthy();
  });

  it('não mantém estado antigo quando a API para de responder', async () => {
    fetchMock.mockImplementation(() => respond(readiness('up')));
    client = renderPage();
    await screen.findByRole('row', { name: /Redis/ });
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    fireEvent.click(screen.getByRole('button', { name: 'Verificar agora' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Disponível')).toBeNull();
  });
});
