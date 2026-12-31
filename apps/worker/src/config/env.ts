import { baseEnvSchema, portSchema } from '@nexoops/backend';
import type { z } from 'zod';

export const workerEnvSchema = baseEnvSchema.extend({
  /** Porta usada apenas para health checks. */
  WORKER_PORT: portSchema.default(3001),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
