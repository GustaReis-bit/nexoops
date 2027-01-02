import type { MonitorState } from '@nexoops/shared';

export const STATE_LABELS: Record<MonitorState, string> = {
  UP: 'Disponível',
  DEGRADED: 'Degradado',
  DOWN: 'Indisponível',
  PAUSED: 'Pausado',
  UNKNOWN: 'Sem dados',
};
