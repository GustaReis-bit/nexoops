import type { MonitorResponse } from '@nexoops/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router';
import { describeError } from '../api/client.js';
import { getMonitor, type MonitorAction, MONITORS_KEY, runMonitorAction } from '../api/monitors.js';
import { useCurrentUser } from '../auth/session.js';
import { Button, ButtonLink, ErrorMessage } from '../components/form.js';
import { MonitorStateBadge } from '../components/MonitorStateBadge.js';
import { MONITOR_MANAGERS } from '../components/roles.js';

export function MonitorPage() {
  const { id = '' } = useParams();
  const canManage = MONITOR_MANAGERS.includes(useCurrentUser().role);
  const monitor = useQuery({
    queryKey: [...MONITORS_KEY, 'detail', id],
    queryFn: () => getMonitor(id),
  });

  return (
    <>
      <Link to="/monitores" className="text-sm text-accent underline">
        Todos os monitores
      </Link>
      {monitor.isError ? (
        <div className="mt-4">
          <ErrorMessage>{describeError(monitor.error)}</ErrorMessage>
        </div>
      ) : monitor.data ? (
        <>
          <header className="mb-6 mt-4">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              {monitor.data.name}
            </h1>
            <div className="mt-2">
              <MonitorStateBadge monitor={monitor.data} />
            </div>
            {monitor.data.description && (
              <p className="mt-3 whitespace-pre-line break-words text-sm text-muted">
                {monitor.data.description}
              </p>
            )}
          </header>
          {canManage && !monitor.data.archivedAt && <Actions monitor={monitor.data} />}
          <Settings monitor={monitor.data} />
        </>
      ) : (
        <p role="status" className="mt-4 text-sm text-muted">
          Carregando monitor…
        </p>
      )}
    </>
  );
}

function Actions({ monitor }: { monitor: MonitorResponse }) {
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: (action: MonitorAction) => runMonitorAction(monitor.id, action),
    // Também em caso de erro: outra pessoa pode ter mudado o monitor.
    onSettled: () => queryClient.invalidateQueries({ queryKey: MONITORS_KEY }),
  });

  return (
    <div className="mb-6 grid gap-3">
      {confirming ? (
        <div
          role="group"
          aria-label="Confirmar arquivamento"
          className="rounded-lg border border-down/40 bg-surface p-4 text-sm"
        >
          <p>As verificações param e o monitor não poderá ser reativado. O histórico é mantido.</p>
          <div className="mt-3 flex gap-2">
            <Button disabled={run.isPending} onClick={() => run.mutate('archive')}>
              Arquivar em definitivo
            </Button>
            <Button onClick={() => setConfirming(false)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/monitores/${monitor.id}/editar`}>Editar</ButtonLink>
          <Button
            disabled={run.isPending}
            onClick={() => run.mutate(monitor.isActive ? 'pause' : 'resume')}
          >
            {monitor.isActive ? 'Pausar' : 'Retomar'}
          </Button>
          <Button onClick={() => setConfirming(true)}>Arquivar</Button>
        </div>
      )}
      {run.isError && <ErrorMessage>{describeError(run.error)}</ErrorMessage>}
    </div>
  );
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function Settings({ monitor }: { monitor: MonitorResponse }) {
  return (
    <section aria-label="Configuração" className="rounded-lg border border-line bg-surface p-5">
      <h2 className="mb-4 font-medium">Configuração</h2>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]">
        <Item label="URL">
          <span className="break-all">{monitor.url}</span>
        </Item>
        <Item label="Método">{monitor.method}</Item>
        <Item label="Intervalo">{monitor.intervalSeconds} s</Item>
        <Item label="Timeout">{monitor.timeoutMs} ms</Item>
        <Item label="Status esperados">{monitor.expectedStatuses.join(', ')}</Item>
        <Item label="Texto esperado">
          <span className="whitespace-pre-wrap break-words">
            {monitor.expectedText ?? 'Nenhum'}
          </span>
        </Item>
        <Item label="Headers">
          {monitor.headerNames.length > 0 ? monitor.headerNames.join(', ') : 'Nenhum'}
        </Item>
        <Item label="Criado">
          {formatDate(monitor.createdAt)} por {monitor.createdBy.name}
        </Item>
        {monitor.archivedAt && <Item label="Arquivado">{formatDate(monitor.archivedAt)}</Item>}
      </dl>
    </section>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}
