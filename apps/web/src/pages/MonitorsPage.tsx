import type { MonitorResponse, MonitorState } from '@nexoops/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { describeError } from '../api/client.js';
import { listMonitors, type MonitorFilters, MONITORS_KEY } from '../api/monitors.js';
import { useCurrentUser } from '../auth/session.js';
import { Button, ButtonLink, ErrorMessage, Field, readField, Select } from '../components/form.js';
import { STATE_LABELS } from '../components/monitor-states.js';
import { MonitorStateBadge } from '../components/MonitorStateBadge.js';
import { Pagination } from '../components/Pagination.js';
import { MONITOR_MANAGERS } from '../components/roles.js';

/** Os filtros ficam no endereço, para sobreviver ao botão voltar e poder ser compartilhados. */
function readFilters(params: URLSearchParams): MonitorFilters {
  const state = params.get('estado') ?? '';
  return {
    page: Math.max(1, Math.trunc(Number(params.get('pagina'))) || 1),
    search: params.get('busca') ?? '',
    state: state in STATE_LABELS ? (state as MonitorState) : '',
    archived: params.get('arquivados') === 'sim',
  };
}

function writeFilters({ page, search, state, archived }: MonitorFilters): Record<string, string> {
  return {
    ...(search ? { busca: search } : {}),
    ...(state ? { estado: state } : {}),
    ...(archived ? { arquivados: 'sim' } : {}),
    ...(page > 1 ? { pagina: String(page) } : {}),
  };
}

export function MonitorsPage() {
  const canManage = MONITOR_MANAGERS.includes(useCurrentUser().role);
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const monitors = useQuery({
    queryKey: [...MONITORS_KEY, 'list', filters],
    queryFn: () => listMonitors(filters),
    placeholderData: keepPreviousData,
  });
  const isFiltered = Boolean(filters.search || filters.state || filters.archived);

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Monitores</h1>
          <p className="mt-1 text-sm text-muted">Os endereços acompanhados pelo NexoOps.</p>
        </div>
        {canManage && (
          <ButtonLink variant="primary" to="/monitores/novo">
            Novo monitor
          </ButtonLink>
        )}
      </header>
      <Filters
        // Recria os campos quando os filtros mudam por fora, como no botão voltar.
        key={params.toString()}
        filters={filters}
        onChange={(next) => setParams(writeFilters(next))}
      />
      {monitors.isError ? (
        <ErrorMessage>{describeError(monitors.error)}</ErrorMessage>
      ) : !monitors.data ? (
        <p role="status" className="text-sm text-muted">
          Carregando monitores…
        </p>
      ) : monitors.data.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line px-5 py-10 text-center text-sm text-muted">
          {isFiltered || monitors.data.total > 0
            ? 'Nenhum monitor encontrado com estes filtros.'
            : 'Nenhum monitor cadastrado ainda.'}
        </div>
      ) : (
        <MonitorTable monitors={monitors.data.items} />
      )}
      {monitors.data && (
        <Pagination
          page={filters.page}
          total={monitors.data.total}
          onChange={(page) => setParams(writeFilters({ ...filters, page }))}
        />
      )}
    </>
  );
}

function Filters(props: { filters: MonitorFilters; onChange: (filters: MonitorFilters) => void }) {
  const { filters, onChange } = props;
  return (
    <form
      role="search"
      aria-label="Filtrar monitores"
      className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_11rem_11rem_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        onChange({
          page: 1,
          search: readField(form, 'search').trim(),
          state: readField(form, 'state') as MonitorFilters['state'],
          archived: readField(form, 'archived') === 'sim',
        });
      }}
    >
      <Field
        label="Nome ou URL"
        name="search"
        type="search"
        required={false}
        maxLength={120}
        defaultValue={filters.search}
      />
      <label className="block text-sm font-medium">
        <span className="mb-1.5 block">Estado</span>
        <Select name="state" defaultValue={filters.state}>
          <option value="">Todos</option>
          {Object.entries(STATE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <label className="block text-sm font-medium">
        <span className="mb-1.5 block">Situação</span>
        <Select name="archived" defaultValue={filters.archived ? 'sim' : ''}>
          <option value="">Em uso</option>
          <option value="sim">Arquivados</option>
        </Select>
      </label>
      <Button type="submit">Filtrar</Button>
    </form>
  );
}

function MonitorTable({ monitors }: { monitors: MonitorResponse[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="text-muted">
          <tr className="border-b border-line">
            <th className="px-5 py-3 font-medium">Monitor</th>
            <th className="px-5 py-3 font-medium">Estado</th>
            <th className="px-5 py-3 text-right font-medium">Intervalo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {monitors.map((monitor) => (
            <tr key={monitor.id}>
              <td className="max-w-0 w-full min-w-48 px-5 py-3">
                <Link
                  to={`/monitores/${monitor.id}`}
                  className="block truncate font-medium hover:text-accent"
                >
                  {monitor.name}
                </Link>
                <div className="truncate text-muted">
                  {monitor.method} {monitor.url}
                </div>
              </td>
              <td className="px-5 py-3">
                <MonitorStateBadge monitor={monitor} />
              </td>
              <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums text-muted">
                {monitor.intervalSeconds} s
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
