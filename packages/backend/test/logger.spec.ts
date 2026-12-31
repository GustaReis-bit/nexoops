import { describe, expect, it } from '@jest/globals';
import { resolveRequestId } from '../src/logging/logger.js';

const UUID = /^[0-9a-f-]{36}$/;

describe('resolveRequestId', () => {
  it('mantém um ID válido', () => {
    expect(resolveRequestId('req-12345678')).toBe('req-12345678');
  });

  it.each([undefined, '', 'curto', 'a'.repeat(65), 'id-valido\n{"level":50}', ['a', 'b']])(
    'gera um novo ID para %j',
    (header) => {
      expect(resolveRequestId(header)).toMatch(UUID);
    },
  );
});
