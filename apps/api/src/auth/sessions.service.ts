import { createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { type Prisma, PrismaService } from '@nexoops/backend';
import { isUUID } from 'class-validator';

type User = Prisma.UserGetPayload<object>;

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Tolerância para quando a resposta da rotação se perde, como ao recarregar a página no meio dela. */
const REUSE_GRACE_MS = 10_000;
const MAX_ROTATION_ATTEMPTS = 3;

export interface ActiveSession {
  id: string;
  user: User;
}

export interface IssuedSession extends ActiveSession {
  refreshToken: string;
  expiresAt: Date;
}

/**
 * Sessões de login. O refresh token é "<id da sessão>.<segredo>", e só o hash do segredo é gravado.
 * Cada renovação troca o segredo. Um segredo já trocado indica roubo e derruba a sessão.
 */
@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(user: User): Promise<IssuedSession> {
    const secret = generateSecret();
    // Aproveita o login para limpar as sessões vencidas do próprio usuário.
    await this.prisma.refreshSession.deleteMany({
      where: { userId: user.id, expiresAt: { lte: new Date() } },
    });
    const session = await this.prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: hash(secret),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return {
      id: session.id,
      user,
      refreshToken: `${session.id}.${secret}`,
      expiresAt: session.expiresAt,
    };
  }

  async findActive(id: string): Promise<ActiveSession | null> {
    const session = await this.findUsable(id);
    return session && { id: session.id, user: session.user };
  }

  /** Troca o refresh token. Devolve null quando ele não vale mais. */
  async rotate(refreshToken: string): Promise<IssuedSession | null> {
    const [id, secret] = refreshToken.split('.');
    if (!id || !secret || !isUUID(id)) return null;
    const received = hash(secret);

    // O update condicional perde a corrida se outra requisição trocou o token antes: relê e reavalia.
    for (let attempt = 0; attempt < MAX_ROTATION_ATTEMPTS; attempt++) {
      const session = await this.findUsable(id);
      if (!session) return null;

      const isCurrent = received === session.tokenHash;
      const isWithinGrace =
        received === session.previousTokenHash &&
        session.rotatedAt !== null &&
        Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
      if (!isCurrent && !isWithinGrace) {
        await this.revoke(id);
        this.logger.warn(`Refresh token reutilizado: sessão ${id} revogada`);
        return null;
      }

      const newSecret = generateSecret();
      const { count } = await this.prisma.refreshSession.updateMany({
        where: { id, tokenHash: session.tokenHash, revokedAt: null },
        data: {
          tokenHash: hash(newSecret),
          ...(isCurrent ? { previousTokenHash: received, rotatedAt: new Date() } : {}),
        },
      });
      if (count === 1) {
        return {
          id,
          user: session.user,
          refreshToken: `${id}.${newSecret}`,
          expiresAt: session.expiresAt,
        };
      }
    }
    return null;
  }

  async revoke(id: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private findUsable(id: string) {
    return this.prisma.refreshSession.findFirst({
      where: { id, revokedAt: null, expiresAt: { gt: new Date() }, user: { status: 'ACTIVE' } },
      include: { user: true },
    });
  }
}

function generateSecret(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 basta: o segredo tem 256 bits aleatórios, então não há o que adivinhar. */
function hash(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}
