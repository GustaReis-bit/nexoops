import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** O token identifica só a sessão. Papel e situação do usuário vêm sempre do banco. */
@Injectable()
export class AccessTokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(sessionId: string): Promise<string> {
    return this.jwt.signAsync({ sid: sessionId });
  }

  /** Devolve o ID da sessão, ou null se o token for inválido ou estiver expirado. */
  async verify(token: string): Promise<string | null> {
    try {
      const { sid } = await this.jwt.verifyAsync<{ sid?: unknown }>(token);
      return typeof sid === 'string' && isUUID(sid) ? sid : null;
    } catch {
      return null;
    }
  }
}
