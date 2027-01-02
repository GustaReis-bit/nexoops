import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@nexoops/shared';
import type { ActiveSession } from './sessions.service.js';

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  session?: ActiveSession;
}

/** Libera a rota sem login. Todas as outras exigem um access token válido. */
export const Public = Reflector.createDecorator<true>();

/** Restringe a rota ou o controller aos papéis informados. */
export const Roles = Reflector.createDecorator<UserRole[]>();

export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { session } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!session) throw new Error('CurrentSession usado em rota pública');
  return session;
});
