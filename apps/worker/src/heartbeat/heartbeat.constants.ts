export const SYSTEM_QUEUE = 'system';
export const HEARTBEAT_JOB = 'heartbeat';
export const HEARTBEAT_KEY = 'nexoops:worker:heartbeat';
export const HEARTBEAT_INTERVAL_MS = 15_000;
/** Tolera duas batidas perdidas antes de considerar a fila parada. */
export const HEARTBEAT_TTL_MS = HEARTBEAT_INTERVAL_MS * 3;
