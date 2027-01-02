import { describe, expect, it } from '@jest/globals';
import { parseEnv } from '@nexoops/backend';
import { apiEnvSchema } from '../src/config/env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'troque-este-segredo-por-um-valor-aleatorio',
};
const parse = (env: Record<string, string>) => parseEnv(apiEnvSchema, { ...base, ...env });

describe('configuração da API', () => {
  it('aceita os valores de exemplo em localhost', () => {
    expect(parse({ WEB_ORIGIN: 'http://localhost:8080' }).JWT_SECRET).toBe(base.JWT_SECRET);
  });

  it('recusa os valores de exemplo fora de localhost', () => {
    const publicSite = { WEB_ORIGIN: 'https://painel.example.com' };
    expect(() => parse(publicSite)).toThrow('JWT_SECRET');
    expect(() =>
      parse({ ...publicSite, JWT_SECRET: 'x'.repeat(32), SETUP_TOKEN: 'troque-este-codigo' }),
    ).toThrow('SETUP_TOKEN');
  });

  it('recusa segredo curto e trata código de instalação vazio como ausente', () => {
    expect(() => parse({ JWT_SECRET: 'curto' })).toThrow('JWT_SECRET');
    expect(parse({ SETUP_TOKEN: '' }).SETUP_TOKEN).toBeUndefined();
  });
});
