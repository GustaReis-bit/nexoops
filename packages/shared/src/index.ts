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

export type UserRole = 'ADMINISTRATOR' | 'OPERATOR' | 'VIEWER';
export type UserStatus = 'ACTIVE' | 'DISABLED';

/** Visão de um usuário devolvida pela API. Nunca inclui o hash da senha. */
export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

/** O refresh token não aparece aqui: ele vai só no cookie HttpOnly. */
export interface AuthResponse {
  accessToken: string;
  /** Validade do access token, em segundos. */
  expiresIn: number;
  user: UserResponse;
}

export interface SetupStatusResponse {
  /** Verdadeiro enquanto não existe nenhum usuário. */
  setupRequired: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
