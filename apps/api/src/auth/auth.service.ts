import { createHash, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordService } from '../users/password.service.js';
import { UsersService } from '../users/users.service.js';
import type { LoginDto, RegisterDto } from './auth.dto.js';
import { type IssuedSession, SessionsService } from './sessions.service.js';

export const SETUP_TOKEN = Symbol('SETUP_TOKEN');

@Injectable()
export class AuthService {
  constructor(
    @Inject(SETUP_TOKEN) private readonly setupToken: string | null,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
  ) {}

  async isSetupRequired(): Promise<boolean> {
    return !(await this.users.hasAny());
  }

  /** Cria o primeiro administrador. Depois disso, só um administrador cadastra usuários. */
  async register({ setupToken, ...data }: RegisterDto): Promise<IssuedSession> {
    if (!(await this.isSetupRequired())) {
      throw new ConflictException('O cadastro inicial já foi concluído.');
    }
    if (!this.setupToken || !sameValue(setupToken, this.setupToken)) {
      throw new ForbiddenException('Código de instalação inválido.');
    }
    return this.sessions.create(await this.users.createFirstAdministrator(data));
  }

  /** A resposta e o tempo são os mesmos para conta inexistente, desativada ou senha errada. */
  async login({ email, password }: LoginDto): Promise<IssuedSession> {
    const user = await this.users.findByEmail(email);
    const matches = await this.passwords.verify(user?.passwordHash ?? null, password);
    if (!user || !matches || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    return this.sessions.create(user);
  }
}

function sameValue(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
