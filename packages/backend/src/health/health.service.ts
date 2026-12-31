import { Logger } from '@nestjs/common';
import type { DependencyCheck, LivenessResponse, ReadinessResponse } from '@nexoops/shared';

/** Resolve quando a dependência está saudável e rejeita quando não está. */
export type HealthIndicator = () => Promise<void>;

export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly service: string,
    private readonly indicators: Record<string, HealthIndicator>,
    private readonly timeoutMs = 2_000,
  ) {}

  /** O processo responde. Não consulta dependências, para não causar reinícios em cascata. */
  live(): LivenessResponse {
    return { status: 'ok', service: this.service, timestamp: new Date().toISOString() };
  }

  async ready(): Promise<ReadinessResponse> {
    const entries = await Promise.all(
      Object.entries(this.indicators).map(
        async ([name, indicator]) => [name, await this.check(name, indicator)] as const,
      ),
    );
    const healthy = entries.every(([, check]) => check.status === 'up');
    return {
      status: healthy ? 'ok' : 'unavailable',
      service: this.service,
      timestamp: new Date().toISOString(),
      checks: Object.fromEntries(entries),
    };
  }

  /** O motivo da falha vai só para o log: a resposta é pública e não deve expor detalhes internos. */
  private async check(name: string, indicator: HealthIndicator): Promise<DependencyCheck> {
    const startedAt = performance.now();
    let timer: NodeJS.Timeout | undefined;
    const elapsed = () => Math.round(performance.now() - startedAt);
    try {
      await Promise.race([
        indicator(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('tempo esgotado')), this.timeoutMs);
        }),
      ]);
      return { status: 'up', latencyMs: elapsed() };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'erro desconhecido';
      this.logger.warn(`Dependência "${name}" indisponível: ${reason}`);
      return { status: 'down', latencyMs: elapsed() };
    } finally {
      clearTimeout(timer);
    }
  }
}
