import { BlockList, isIPv4, isIPv6 } from 'node:net';

/** Faixas que não são endereços públicos (registros de uso especial da IANA). */
const RESERVED_IPV4 = toBlockList('ipv4', [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]);

/** Só esta faixa é roteada na internet. Loopback, ULA, link-local e IPv4 mapeado ficam fora dela. */
const GLOBAL_IPV6 = toBlockList('ipv6', [['2000::', 3]]);

/** Exceções dentro da faixa global. Teredo (2001::/32) e 6to4 (2002::/16) embutem um IPv4. */
const RESERVED_IPV6 = toBlockList('ipv6', [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
]);

/** Verdadeiro só para um IP roteável na internet. Qualquer outro texto devolve falso. */
export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !RESERVED_IPV4.check(address, 'ipv4');
  return (
    isIPv6(address) && GLOBAL_IPV6.check(address, 'ipv6') && !RESERVED_IPV6.check(address, 'ipv6')
  );
}

function toBlockList(family: 'ipv4' | 'ipv6', ranges: [network: string, prefix: number][]) {
  const list = new BlockList();
  for (const [network, prefix] of ranges) list.addSubnet(network, prefix, family);
  return list;
}
