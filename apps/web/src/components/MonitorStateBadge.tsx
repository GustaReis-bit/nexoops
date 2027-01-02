import type { MonitorResponse, MonitorState } from '@nexoops/shared';
import { STATE_LABELS } from './monitor-states.js';

const STYLES: Record<MonitorState, { dot: string; text: string }> = {
  UP: { dot: 'bg-up', text: 'text-up' },
  DEGRADED: { dot: 'bg-degraded', text: 'text-degraded' },
  DOWN: { dot: 'bg-down', text: 'text-down' },
  PAUSED: { dot: 'border border-muted', text: 'text-muted' },
  UNKNOWN: { dot: 'bg-muted', text: 'text-muted' },
};

/** O estado sempre aparece em texto; a cor é só reforço. */
export function MonitorStateBadge({
  monitor,
}: {
  monitor: Pick<MonitorResponse, 'currentState' | 'archivedAt'>;
}) {
  const { dot, text } = STYLES[monitor.currentState];
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium ${text}`}
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {monitor.archivedAt ? 'Arquivado' : STATE_LABELS[monitor.currentState]}
    </span>
  );
}
