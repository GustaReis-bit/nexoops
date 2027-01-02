import { describe, expect, it } from '@jest/globals';
import { findHeadersProblem, mergeHeaders } from '../src/monitors/monitor-headers.js';

describe('findHeadersProblem', () => {
  it('aceita headers comuns e header sem valor, que a edição mantém', () => {
    const headers = [
      { name: 'Accept', value: 'application/json' },
      { name: 'X-Client', value: 'nexoops' },
      { name: 'Accept-Language' },
    ];
    expect(findHeadersProblem(headers)).toBeNull();
    expect(findHeadersProblem([])).toBeNull();
  });

  it.each([
    'Host',
    'connection',
    'Content-Length',
    'Transfer-Encoding',
    'X-Forwarded-For',
    'Proxy-Connection',
    'Metadata-Flavor',
    'Metadata',
  ])('recusa %s, que é controlado pelo cliente HTTP ou perigoso', (name) =>
    expect(findHeadersProblem([{ name, value: 'x' }])).toContain('não pode ser configurado'),
  );

  it.each(['Authorization', 'Cookie', 'X-API-Key', 'X-Auth', 'X-Access-Token', 'Client-Secret'])(
    'recusa %s, que levaria uma credencial',
    (name) => {
      const problem = findHeadersProblem([{ name, value: 'valor-sigiloso' }]);
      expect(problem).toContain('credencia');
      expect(problem).not.toContain('valor-sigiloso');
    },
  );

  it('recusa credencial em header de outro nome, sem repetir o valor', () => {
    const problem = findHeadersProblem([{ name: 'X-Custom', value: 'Bearer abc123' }]);
    expect(problem).toContain('credencia');
    expect(problem).not.toContain('abc123');
  });

  it.each([
    ['injeção por quebra de linha', [{ name: 'X-A', value: 'a\r\nHost: interno' }]],
    ['valor com acento', [{ name: 'X-A', value: 'olá' }]],
    ['valor vazio', [{ name: 'X-A', value: '' }]],
    ['valor que não é texto', [{ name: 'X-A', value: 1 }]],
    ['valor longo demais', [{ name: 'X-A', value: 'a'.repeat(501) }]],
    ['nome com espaço', [{ name: 'X A', value: 'a' }]],
    ['nome vazio', [{ name: '', value: 'a' }]],
    ['campo desconhecido', [{ name: 'X-A', value: 'a', extra: 1 }]],
    ['item nulo', [null]],
    ['repetição com outra caixa', [{ name: 'X-A' }, { name: 'x-a' }]],
    ['headers demais', Array.from({ length: 11 }, (_, i) => ({ name: `X-${i}`, value: 'a' }))],
    ['objeto no lugar da lista', { 'X-A': 'a' }],
    ['null', null],
  ])('recusa %s', (_, headers) => expect(findHeadersProblem(headers)).not.toBeNull());
});

describe('mergeHeaders', () => {
  const saved = [
    { name: 'X-A', value: '1' },
    { name: 'X-B', value: '2' },
  ];

  it('mantém o valor salvo, troca o enviado e remove o que saiu da lista', () => {
    expect(mergeHeaders([{ name: 'x-a' }, { name: 'X-C', value: '3' }], saved)).toEqual({
      headers: [
        { name: 'x-a', value: '1' },
        { name: 'X-C', value: '3' },
      ],
    });
  });

  it('aponta o header novo que veio sem valor', () => {
    expect(mergeHeaders([{ name: 'X-Novo' }], saved)).toEqual({ missing: 'X-Novo' });
  });
});
