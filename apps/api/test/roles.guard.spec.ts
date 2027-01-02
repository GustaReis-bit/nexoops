import { describe, expect, it } from '@jest/globals';
import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@nexoops/shared';
import { Roles } from '../src/auth/auth.decorators.js';
import { RolesGuard } from '../src/auth/roles.guard.js';

class SampleController {
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  restricted(): void {}

  open(): void {}
}

function canActivate(method: 'restricted' | 'open', role?: UserRole): boolean {
  const session = role && { id: 'sessao', user: { role } };
  const context = {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- só os metadados são lidos
    getHandler: () => SampleController.prototype[method],
    getClass: () => SampleController,
    switchToHttp: () => ({ getRequest: () => ({ session }) }),
  } as unknown as ExecutionContext;
  return new RolesGuard(new Reflector()).canActivate(context);
}

describe('RolesGuard', () => {
  it.each<UserRole>(['ADMINISTRATOR', 'OPERATOR'])('libera %s na rota restrita', (role) => {
    expect(canActivate('restricted', role)).toBe(true);
  });

  it('barra papel fora da lista e requisição sem sessão', () => {
    expect(() => canActivate('restricted', 'VIEWER')).toThrow(ForbiddenException);
    expect(() => canActivate('restricted')).toThrow(ForbiddenException);
  });

  it('não exige papel quando a rota não declara nenhum', () => {
    expect(canActivate('open', 'VIEWER')).toBe(true);
  });
});
