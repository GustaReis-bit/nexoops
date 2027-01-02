import type { ApiErrorResponse, AuthResponse } from '@nexoops/shared';

const BASE = '/api';

/** Itens por página em todas as listagens. */
export const PAGE_SIZE = 20;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

/** Texto pronto para a tela, seja a falha da API ou da rede. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) return [error.message, ...error.details].join(' ');
  return 'Não foi possível falar com a API. Verifique a conexão e tente de novo.';
}

// O access token fica só em memória: um script injetado não o encontra no armazenamento do navegador.
let accessToken: string | null = null;
let onSessionLost: () => void = () => undefined;
let pendingRefresh: Promise<AuthResponse | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** Registra o que fazer quando a sessão termina no servidor. Devolve a função que desfaz. */
export function handleSessionLost(handler: () => void): () => void {
  onSessionLost = handler;
  return () => {
    onSessionLost = () => undefined;
  };
}

/** Envia sem token e sem renovar a sessão. */
export async function requestPublic<T>(method: string, path: string, body?: unknown): Promise<T> {
  return readBody<T>(await send(method, path, body));
}

/** Envia com o access token. Se ele venceu, renova a sessão e repete uma vez. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response = await send(method, path, body, accessToken);
  if (response.status === 401) {
    const renewed = await refreshSession();
    if (!renewed) {
      onSessionLost();
    } else {
      response = await send(method, path, body, renewed.accessToken);
    }
  }
  return readBody<T>(response);
}

/**
 * Troca o cookie de sessão por um novo access token. Devolve null se não há sessão.
 * Chamadas simultâneas compartilham a mesma troca, e o lock serializa as abas: cada refresh token
 * só pode ser usado uma vez.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  pendingRefresh ??= withRefreshLock(async () => {
    const response = await send('POST', '/auth/refresh');
    const session = response.status === 401 ? null : await readBody<AuthResponse>(response);
    accessToken = session?.accessToken ?? null;
    return session;
  }).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

/** Web Locks só existe em contexto seguro (HTTPS ou localhost). */
function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = (navigator as Partial<Navigator>).locks;
  return locks ? locks.request('nexoops-refresh', work) : work();
}

function send(
  method: string,
  path: string,
  body?: unknown,
  token: string | null = null,
): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? null : JSON.stringify(body),
  });
}

async function readBody<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;
  const error = body as Partial<ApiErrorResponse> | null;
  throw new ApiError(
    response.status,
    error?.message ?? `Resposta inesperada da API (HTTP ${response.status}).`,
    error?.details,
  );
}
