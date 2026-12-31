import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessTokenService } from './access-token.service.js';
import { type AuthenticatedRequest, Public } from './auth.decorators.js';
import { SessionsService } from './sessions.service.js';

/**
 * Exige um access token válido em toda rota que não seja @Public.
 * A sessão e o usuário são lidos do banco a cada requisição: logout, desativação e troca de papel
 * valem na hora, sem esperar o token expirar.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokens: AccessTokenService,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride(Public, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    const sessionId =
      scheme?.toLowerCase() === 'bearer' && token ? await this.accessTokens.verify(token) : null;
    const session = sessionId ? await this.sessions.findActive(sessionId) : null;
    if (!session) throw new UnauthorizedException('Autenticação necessária.');

    request.session = session;
    return true;
  }
}
