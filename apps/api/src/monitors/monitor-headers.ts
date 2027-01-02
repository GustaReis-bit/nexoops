import { MONITOR_LIMITS, type MonitorHeaderInput } from '@nexoops/shared';

export interface MonitorHeader {
  name: string;
  value: string;
}

const HEADER_NAME = /^[a-z0-9!#$%&'*+.^_`|~-]+$/i;
/** ASCII visível e espaço. Sem quebras de linha, que permitiriam injetar outros headers. */
const HEADER_VALUE = /^[\x20-\x7e]+$/;

/** Headers que o cliente HTTP controla ou que mudariam o destino e a origem aparentes. */
const MANAGED_HEADERS = new Set([
  'connection',
  'content-length',
  'expect',
  'forwarded',
  'host',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'via',
]);
const MANAGED_PREFIXES = ['proxy-', 'sec-', 'x-forwarded-', 'x-real-'];
/** Exigidos pelos endpoints de metadata do Google Cloud e do Azure. */
const METADATA_HEADERS = new Set(['metadata', 'metadata-flavor']);

/** O NexoOps não guarda credenciais dos serviços monitorados (seção 6.1 da especificação). */
const CREDENTIAL_NAME = /auth|cookie|credential|key|passw|secret|session|token/i;
const CREDENTIAL_VALUE = /^(basic|bearer|digest)\s/i;

/** Devolve o primeiro problema da lista, ou null. As mensagens nunca repetem o valor recebido. */
export function findHeadersProblem(headers: unknown): string | null {
  if (!Array.isArray(headers)) return 'Os headers devem ser uma lista.';
  if (headers.length > MONITOR_LIMITS.headers) {
    return `Use no máximo ${MONITOR_LIMITS.headers} headers.`;
  }
  const seen = new Set<string>();
  for (const header of headers as unknown[]) {
    const problem = findHeaderProblem(header);
    if (problem) return problem;
    const name = (header as MonitorHeaderInput).name.toLowerCase();
    if (seen.has(name)) return `O header ${name} está repetido.`;
    seen.add(name);
  }
  return null;
}

function findHeaderProblem(header: unknown): string | null {
  if (typeof header !== 'object' || header === null) return 'Cada header deve ter nome e valor.';
  const { name, value, ...rest } = header as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return 'Cada header aceita só nome e valor.';
  if (
    typeof name !== 'string' ||
    name.length > MONITOR_LIMITS.headerNameLength ||
    !HEADER_NAME.test(name)
  ) {
    return 'Há um header com nome inválido.';
  }

  const normalized = name.toLowerCase();
  if (
    MANAGED_HEADERS.has(normalized) ||
    METADATA_HEADERS.has(normalized) ||
    MANAGED_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  ) {
    return `O header ${name} não pode ser configurado.`;
  }
  if (CREDENTIAL_NAME.test(name)) {
    return `O header ${name} parece levar uma credencial, e o NexoOps não guarda credenciais.`;
  }

  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    value.length > MONITOR_LIMITS.headerValueLength ||
    !HEADER_VALUE.test(value)
  ) {
    return `O valor do header ${name} é inválido.`;
  }
  if (CREDENTIAL_VALUE.test(value)) {
    return `O valor do header ${name} parece uma credencial, e o NexoOps não guarda credenciais.`;
  }
  return null;
}

/**
 * Completa com os valores salvos os headers enviados sem valor. A API nunca devolve os valores,
 * então é assim que a edição mantém um header. Devolve o nome do primeiro que não tem valor.
 */
export function mergeHeaders(
  inputs: MonitorHeaderInput[],
  saved: MonitorHeader[],
): { headers: MonitorHeader[] } | { missing: string } {
  const headers: MonitorHeader[] = [];
  for (const { name, value } of inputs) {
    const kept = saved.find((header) => header.name.toLowerCase() === name.toLowerCase());
    const merged = value ?? kept?.value;
    if (merged === undefined) return { missing: name };
    headers.push({ name, value: merged });
  }
  return { headers };
}
