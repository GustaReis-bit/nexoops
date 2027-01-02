import { isIP } from 'node:net';
import { isPublicAddress } from './public-address.js';

/** Sufixos que só existem dentro de uma máquina ou de uma rede privada. */
const PRIVATE_SUFFIXES = ['localhost', 'local', 'internal', 'home.arpa'];

export class InvalidTargetUrlError extends Error {}

/**
 * Valida o endereço de um monitor e devolve a forma normalizada.
 *
 * É a primeira barreira contra SSRF e não consulta o DNS: um nome público ainda pode apontar para
 * um IP interno. Quem acessar a URL precisa resolver o nome e checar cada IP com isPublicAddress.
 */
export function normalizeTargetUrl(input: string): string {
  const url = URL.parse(input.trim());
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new InvalidTargetUrlError('Informe uma URL completa, com http:// ou https://.');
  }
  if (url.username || url.password) {
    throw new InvalidTargetUrlError('A URL não pode ter usuário e senha.');
  }
  if (!isPublicHost(url.hostname)) {
    throw new InvalidTargetUrlError('A URL deve apontar para um endereço público na internet.');
  }
  // O fragmento nunca é enviado ao servidor.
  url.hash = '';
  return url.href;
}

/** Recebe o host já normalizado por URL, que converte formas como 0x7f.1 e 2130706433 em 127.0.0.1. */
function isPublicHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isIP(host)) return isPublicAddress(host);
  // Nomes sem ponto são resolvidos na rede local, como os serviços do Docker Compose.
  if (!host.includes('.')) return false;
  return !PRIVATE_SUFFIXES.some((suffix) => host.endsWith(`.${suffix}`));
}
