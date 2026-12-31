import type { ReadinessResponse } from '@nexoops/shared';

function isReadiness(value: unknown): value is ReadinessResponse {
  return typeof value === 'object' && value !== null && 'checks' in value && 'status' in value;
}

/** A API responde 503 com o mesmo corpo quando uma dependência cai: isso é resultado, não erro. */
export async function fetchReadiness(signal?: AbortSignal): Promise<ReadinessResponse> {
  const response = await fetch('/api/health/ready', { signal: signal ?? null });
  const body: unknown = await response.json().catch(() => null);
  if (!isReadiness(body)) {
    throw new Error(`Resposta inesperada da API (HTTP ${response.status})`);
  }
  return body;
}
