import { describe, expect, it } from '@jest/globals';
import { isPublicAddress } from '../src/network/public-address.js';
import { normalizeTargetUrl } from '../src/network/target-url.js';

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '100.63.255.255', '172.32.0.1', '2606:4700::1111', '2a00:1450:4001::1'])(
    'aceita %s',
    (address) => expect(isPublicAddress(address)).toBe(true),
  );

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.31.255.255',
    '192.168.0.1',
    '198.19.0.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:8.8.8.8',
    '::ffff:127.0.0.1',
    '64:ff9b::7f00:1',
    'fc00::1',
    'fe80::1',
    'fe80::1%eth0',
    'ff02::1',
    '2001::1',
    '2001:db8::1',
    '2002:7f00:1::',
    '',
    'example.com',
  ])('recusa "%s"', (address) => expect(isPublicAddress(address)).toBe(false));
});

describe('normalizeTargetUrl', () => {
  it.each([
    ['https://example.com', 'https://example.com/'],
    ['  HTTPS://API.Example.com:443/v1?a=1#topo ', 'https://api.example.com/v1?a=1'],
    ['http://ação.example.com:8080/x', 'http://xn--ao-siap.example.com:8080/x'],
    ['http://8.8.8.8/', 'http://8.8.8.8/'],
    ['https://[2606:4700::1111]/', 'https://[2606:4700::1111]/'],
  ])('normaliza %s', (input, expected) => expect(normalizeTargetUrl(input)).toBe(expected));

  it.each(['', 'example.com', '/health', 'ftp://example.com', 'file:///etc/passwd', 'http://'])(
    'recusa "%s", que não é HTTP',
    (input) => expect(() => normalizeTargetUrl(input)).toThrow('URL completa'),
  );

  it('recusa credenciais sem repeti-las no erro', () => {
    const attempt = () => normalizeTargetUrl('https://ana:segredo@example.com');
    expect(attempt).toThrow('usuário e senha');
    expect(attempt).not.toThrow('segredo');
  });

  it.each([
    'http://localhost:3000',
    'http://LOCALHOST./',
    'http://api.localhost',
    'http://postgres:5432',
    'http://printer.local',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://127.0.0.1',
    'http://127.1',
    'http://2130706433',
    'http://0x7f.0.0.1',
    'http://0177.0.0.1',
    'http://①②⑦.0.0.1',
    'http://127.0.0.1.',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[fd00:ec2::254]/',
  ])('recusa o destino interno %s', (input) =>
    expect(() => normalizeTargetUrl(input)).toThrow('endereço público'),
  );
});
