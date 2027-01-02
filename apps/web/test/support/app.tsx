import { jest } from '@jest/globals';
import type { AuthResponse, UserResponse, UserRole } from '@nexoops/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setAccessToken } from '../../src/api/client.js';
import { App } from '../../src/App.js';
import { SessionProvider } from '../../src/auth/SessionProvider.js';

export const person = (id: string, name: string, role: UserRole): UserResponse => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  role,
  status: 'ACTIVE',
  createdAt: '2026-12-31T12:00:00.000Z',
});
export const auth = (role: UserRole, accessToken = 'token-1'): AuthResponse => ({
  accessToken,
  expiresIn: 900,
  user: person('1', 'Ada', role),
});

export type Handler = (init: RequestInit) => [status: number, body?: unknown];
const fetchMock = jest.fn<typeof fetch>();
globalThis.fetch = fetchMock;

/** Chamadas feitas a uma rota, no formato "MÉTODO /rota". */
export const calls = (route: string) =>
  fetchMock.mock.calls.filter(([url, init]) => `${init?.method} ${url as string}` === route);

let client: QueryClient | undefined;
export function renderApp(path: string) {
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

export const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Simula a API com respostas por "MÉTODO /rota". O objeto devolvido pode mudar durante o teste. */
export function mockApi(routes: Record<string, Handler>): Record<string, Handler> {
  fetchMock.mockImplementation((url, init) => {
    const [status, body] = routes[`${init?.method} ${url as string}`]?.(init ?? {}) ?? [404];
    return Promise.resolve({
      status,
      ok: status < 400,
      json: () => Promise.resolve(body),
    } as Response);
  });
  return routes;
}

export function cleanupApp(): void {
  cleanup();
  client?.clear();
  setAccessToken(null);
}
