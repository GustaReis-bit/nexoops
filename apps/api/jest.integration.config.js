import { loadDotEnv } from '@nexoops/backend';
import preset from '../../jest.preset.js';

// O sandbox do Jest copia process.env, então o .env precisa ser carregado aqui.
loadDotEnv();

// Exige PostgreSQL e Redis reais: DATABASE_URL e REDIS_URL, ou o .env da raiz.
export default {
  ...preset,
  testMatch: ['<rootDir>/test/**/*.int-spec.ts'],
  globalSetup: '<rootDir>/test/support/database-setup.js',
  globalTeardown: '<rootDir>/test/support/database-teardown.js',
  testTimeout: 15_000,
};
