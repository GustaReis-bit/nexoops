import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { HealthService } from '../src/health/health.service.js';

const up = () => Promise.resolve();

describe('HealthService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fica pronto quando todas as dependências respondem', async () => {
    const result = await new HealthService('api', { database: up, redis: up }).ready();
    expect(result.status).toBe('ok');
    expect(Object.keys(result.checks)).toEqual(['database', 'redis']);
  });

  it('identifica a dependência que falhou sem expor o motivo', async () => {
    const fail = () => Promise.reject(new Error('senha incorreta para nexoops@10.0.0.5'));
    const result = await new HealthService('api', { database: fail, redis: up }).ready();
    expect(result.status).toBe('unavailable');
    expect(result.checks['database']?.status).toBe('down');
    expect(result.checks['redis']?.status).toBe('up');
    expect(JSON.stringify(result)).not.toContain('10.0.0.5');
  });

  it('trata dependência travada como indisponível', async () => {
    const hang = () => new Promise<void>(() => undefined);
    const result = await new HealthService('api', { redis: hang }, 20).ready();
    expect(result.checks['redis']?.status).toBe('down');
  });

  it('liveness não consulta dependências', () => {
    const indicator = jest.fn(up);
    expect(new HealthService('api', { database: indicator }).live().status).toBe('ok');
    expect(indicator).not.toHaveBeenCalled();
  });
});
