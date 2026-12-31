import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Sem fallback proposital: `prisma generate` funciona sem banco,
  // e os comandos de migration falham com erro claro se a variável faltar.
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
