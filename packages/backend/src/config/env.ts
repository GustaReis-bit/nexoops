import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const urlWithProtocol = (protocols: string[]) =>
  z.string().refine((value) => protocols.includes(URL.parse(value)?.protocol ?? ''), {
    message: `deve ser uma URL ${protocols.join(' ou ')}`,
  });

export const portSchema = z.coerce.number().int().min(1).max(65535);

/** Variáveis usadas tanto pela API quanto pelo worker. */
export const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: urlWithProtocol(['postgresql:', 'postgres:']),
  REDIS_URL: urlWithProtocol(['redis:', 'rediss:']),
});

export type BaseEnv = z.infer<typeof baseEnvSchema>;

/**
 * Valida as variáveis de ambiente e interrompe a inicialização se algo estiver errado.
 * O erro cita só o nome da variável e o motivo, nunca o valor, que pode ser um segredo.
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  env: NodeJS.ProcessEnv = process.env,
): z.output<T> {
  const result = schema.safeParse(env);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
  );
  throw new Error(`Configuração de ambiente inválida:\n${problems.join('\n')}`);
}

/** Carrega o .env da raiz do monorepo em desenvolvimento. Não sobrescreve o que já está definido. */
export function loadDotEnv(cwd = process.cwd()): void {
  const file = [resolve(cwd, '.env'), resolve(cwd, '../../.env')].find((path) => existsSync(path));
  if (file) process.loadEnvFile(file);
}
