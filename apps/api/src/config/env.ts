import { baseEnvSchema, portSchema } from '@nexoops/backend';
import { z } from 'zod';

export const apiEnvSchema = baseEnvSchema.extend({
  API_PORT: portSchema.default(3000),
  /** Única origem autorizada pelo CORS. */
  WEB_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
  SWAGGER_ENABLED: z.stringbool().default(true),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;
