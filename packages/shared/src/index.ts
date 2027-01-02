/** Contratos e limites comuns à API, ao worker e à interface web. Sem dependências de runtime. */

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

export type MonitorMethod = 'GET' | 'HEAD';
export type MonitorState = 'UNKNOWN' | 'UP' | 'DEGRADED' | 'DOWN' | 'PAUSED';

/** Limites validados pela API e repetidos no formulário. */
export const MONITOR_LIMITS = {
  /** Monitores não arquivados em toda a instalação. */
  total: 50,
  nameLength: 120,
  descriptionLength: 500,
  urlLength: 2048,
  /** O timeout máximo é menor que o intervalo mínimo: uma verificação nunca alcança a seguinte. */
  intervalSeconds: { min: 60, max: 86_400, default: 60 },
  timeoutMs: { min: 1_000, max: 30_000, default: 10_000 },
  expectedStatuses: 20,
  expectedTextLength: 200,
  headers: 10,
  headerNameLength: 64,
  headerValueLength: 500,
} as const;

/** Campos comuns à criação, à edição e à leitura de um monitor. */
export interface MonitorSettings {
  name: string;
  description: string | null;
  url: string;
  method: MonitorMethod;
  intervalSeconds: number;
  timeoutMs: number;
  expectedStatuses: number[];
  expectedText: string | null;
}

/** Visão de um monitor devolvida pela API. Traz só os nomes dos headers, nunca os valores. */
export interface MonitorResponse extends MonitorSettings {
  id: string;
  headerNames: string[];
  isActive: boolean;
  currentState: MonitorState;
  createdBy: { id: string; name: string };
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MonitorHeaderInput {
  name: string;
  /** Ausente na edição: mantém o valor já salvo para este nome. */
  value?: string;
}

export interface CreateMonitorRequest extends MonitorSettings {
  headers: MonitorHeaderInput[];
  /** Falso cria o monitor já pausado. */
  isActive: boolean;
}

export type UpdateMonitorRequest = Partial<Omit<CreateMonitorRequest, 'isActive'>>;
