import type { ReadinessResponse } from '@nexoops/shared';
import { useQuery } from '@tanstack/react-query';
import { fetchReadiness } from '../api/health.js';
import { StatusBadge } from '../components/StatusBadge.js';

const DEPENDENCY_LABELS: Record<string, string> = { database: 'PostgreSQL', redis: 'Redis' };
const REFRESH_MS = 15_000;

export function SystemPage() {
  const query = useQuery({
    queryKey: ['readiness'],
    queryFn: ({ signal }) => fetchReadiness(signal),
    refetchInterval: REFRESH_MS,
  });

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sistema</h1>
          <p className="mt-1 text-sm text-muted">Estado da API do NexoOps e das dependências.</p>
        </div>
        <button
          type="button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="rounded-md border border-line px-3 py-2 text-sm hover:border-accent disabled:opacity-60"
        >
          {query.isFetching ? 'Verificando…' : 'Verificar agora'}
        </button>
      </header>
      {/* Um erro na última consulta vence dados antigos: não mostrar "disponível" sem confirmação. */}
      {query.isError ? (
        <Unreachable />
      ) : query.data ? (
        <Dependencies readiness={query.data} />
      ) : (
        <p role="status" className="text-sm text-muted">
          Consultando a API…
        </p>
      )}
    </>
  );
}

function Unreachable() {
  return (
    <div role="alert" className="rounded-lg border border-down/40 bg-surface p-5">
      <h2 className="font-medium text-down">Não foi possível falar com a API</h2>
      <p className="mt-1 text-sm text-muted">
        Confirme se ela está em execução. A próxima tentativa é automática.
      </p>
    </div>
  );
}

function Dependencies({ readiness }: { readiness: ReadinessResponse }) {
  const checkedAt = new Date(readiness.timestamp).toLocaleTimeString('pt-BR');
  return (
    <section aria-label="Dependências" className="rounded-lg border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-medium">Componente</th>
              <th className="px-5 py-3 font-medium">Estado</th>
              <th className="px-5 py-3 text-right font-medium">Resposta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            <tr>
              <td className="px-5 py-3">API</td>
              <td className="px-5 py-3">
                <StatusBadge status="up" />
              </td>
              <td className="px-5 py-3 text-right text-muted">–</td>
            </tr>
            {Object.entries(readiness.checks).map(([name, check]) => (
              <tr key={name}>
                <td className="px-5 py-3">{DEPENDENCY_LABELS[name] ?? name}</td>
                <td className="px-5 py-3">
                  <StatusBadge status={check.status} />
                </td>
                <td className="px-5 py-3 text-right tabular-nums text-muted">
                  {check.latencyMs} ms
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-muted">
        Última verificação às {checkedAt}
      </p>
    </section>
  );
}
