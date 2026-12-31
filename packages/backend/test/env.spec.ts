import { describe, expect, it } from '@jest/globals';
import { baseEnvSchema, parseEnv } from '../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
};

describe('parseEnv', () => {
  it('aplica os padrões', () => {
    expect(parseEnv(baseEnvSchema, valid)).toMatchObject({
      NODE_ENV: 'development',
      LOG_LEVEL: 'info',
    });
  });

  it('lista todas as variáveis inválidas de uma vez', () => {
    expect(() => parseEnv(baseEnvSchema, {})).toThrow(/DATABASE_URL[\s\S]*REDIS_URL/);
  });

  it('não vaza o valor da variável na mensagem de erro', () => {
    const run = () =>
      parseEnv(baseEnvSchema, { ...valid, DATABASE_URL: 'mysql://root:segredo@localhost/db' });
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).not.toThrow(/segredo/);
  });
});
