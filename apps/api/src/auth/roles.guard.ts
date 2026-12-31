import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type AuthenticatedRequest, Roles } from './auth.decorators.js';

/** Roda depois do AuthGuard e aplica o @Roles da rota ou do controller. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed) return true;

    const { session } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!session || !allowed.includes(session.user.role)) {
      throw new ForbiddenException('Seu papel não permite esta ação.');
    }
    return true;
  }
}
