import type { DependencyStatus } from '@nexoops/shared';

const STYLES: Record<DependencyStatus, { label: string; dot: string; text: string }> = {
  up: { label: 'Disponível', dot: 'bg-up', text: 'text-up' },
  down: { label: 'Indisponível', dot: 'bg-down', text: 'text-down' },
};

/** O estado sempre aparece em texto; a cor é só reforço. */
export function StatusBadge({ status }: { status: DependencyStatus }) {
  const { label, dot, text } = STYLES[status];
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium ${text}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
