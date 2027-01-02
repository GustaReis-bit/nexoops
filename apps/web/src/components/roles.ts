import type { UserRole } from '@nexoops/shared';

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMINISTRATOR: 'Administrador',
  OPERATOR: 'Operador',
  VIEWER: 'Leitor',
};

/** Quem cria, edita, pausa e arquiva monitores. A API aplica a mesma regra. */
export const MONITOR_MANAGERS: UserRole[] = ['ADMINISTRATOR', 'OPERATOR'];
