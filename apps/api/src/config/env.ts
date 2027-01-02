import { baseEnvSchema, portSchema } from '@nexoops/backend';
import { z } from 'zod';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
/** Início dos valores de exemplo do .env.example, que são públicos. */
const PLACEHOLDER_PREFIX = 'troque-';

export const apiEnvSchema = baseEnvSchema
  .extend({
    API_PORT: portSchema.default(3000),
    /** Única origem autorizada pelo CORS. */
    WEB_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
    SWAGGER_ENABLED: z.stringbool().default(true),
    /** Assina os access tokens (HS256). */
    JWT_SECRET: z.string().min(32),
    /** Exigido para cadastrar o primeiro administrador. Vazio desativa o cadastro inicial. */
    SETUP_TOKEN: z
      .union([z.literal(''), z.string().min(16)])
      .optional()
      .transform((value) => value || undefined),
    /** Quantos proxies reversos confiáveis ficam na frente da API. Define o IP do rate limiting. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  })
  .superRefine((env, context) => {
    if (LOCAL_HOSTS.includes(new URL(env.WEB_ORIGIN).hostname)) return;
    for (const name of ['JWT_SECRET', 'SETUP_TOKEN'] as const) {
      if (env[name]?.startsWith(PLACEHOLDER_PREFIX)) {
        context.addIssue({
          code: 'custom',
          path: [name],
          message: 'o valor de exemplo só é aceito em localhost',
        });
      }
    }
  });

export type ApiEnv = z.infer<typeof apiEnvSchema>;
