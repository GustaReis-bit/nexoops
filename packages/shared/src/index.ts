/** Contratos trocados entre API, worker e interface web. Sem dependências de runtime. */

export type DependencyStatus = 'up' | 'down';

export interface DependencyCheck {
  status: DependencyStatus;
  /** Tempo gasto na checagem, em milissegundos inteiros. */
  latencyMs: number;
}

export interface LivenessResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface ReadinessResponse {
  status: 'ok' | 'unavailable';
  service: string;
  timestamp: string;
  checks: Record<string, DependencyCheck>;
}

/** Formato único de erro da API. */
export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  /** Presente apenas em erros de validação. */
  details?: string[];
  requestId: string;
  timestamp: string;
}
