import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PrismaService } from '@nexoops/backend';

const BACKEND = fileURLToPath(new URL('../../../../packages/backend', import.meta.url));

/**
 * Cria um banco descartável com as migrations aplicadas. Os testes do cadastro inicial precisam
 * de um banco vazio, e assim nunca tocam nos dados de desenvolvimento.
 */
export default async function setup() {
  const adminUrl = process.env.DATABASE_URL;
  if (!adminUrl) throw new Error('Defina DATABASE_URL para rodar os testes de integração.');
  const name = `nexoops_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new PrismaService(adminUrl);
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE ${name}`);
  } finally {
    await admin.$disconnect();
  }
  globalThis.__testDatabase = { adminUrl, name };

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.href;
  execFileSync('pnpm', ['db:deploy'], { cwd: BACKEND, env: process.env, stdio: 'pipe' });
}
