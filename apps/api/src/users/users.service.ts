import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrismaService } from '@nexoops/backend';
import type { PaginationQueryDto } from '../common/pagination.dto.js';
import { PasswordService } from './password.service.js';
import type { ChangePasswordDto, CreateUserDto, UpdateUserDto } from './users.dto.js';

type User = Prisma.UserGetPayload<object>;

/** Chave do advisory lock que serializa as mudanças em quem é administrador. */
const ADMINISTRATORS_LOCK = 7_301;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  async hasAny(): Promise<boolean> {
    return (await this.prisma.user.findFirst({ select: { id: true } })) !== null;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async list({ page, pageSize }: PaginationQueryDto): Promise<{ items: User[]; total: number }> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count(),
    ]);
    return { items, total };
  }

  async createFirstAdministrator(data: Omit<CreateUserDto, 'role'>): Promise<User> {
    const { password, ...fields } = data;
    const passwordHash = await this.passwords.hash(password);
    return this.withAdministratorsLock(async (tx) => {
      if (await tx.user.findFirst({ select: { id: true } })) {
        throw new ConflictException('O cadastro inicial já foi concluído.');
      }
      return tx.user.create({ data: { ...fields, passwordHash, role: 'ADMINISTRATOR' } });
    });
  }

  async create({ password, ...fields }: CreateUserDto, actorId: string): Promise<User> {
    const passwordHash = await this.passwords.hash(password);
    try {
      const user = await this.prisma.user.create({ data: { ...fields, passwordHash } });
      this.logger.log(`Usuário ${user.id} criado como ${user.role} por ${actorId}`);
      return user;
    } catch (error) {
      if (hasPrismaCode(error, 'P2002')) {
        throw new ConflictException('Já existe um usuário com este e-mail.');
      }
      throw error;
    }
  }

  /** Muda papel ou situação, sempre mantendo ao menos um administrador ativo. */
  async update(id: string, { role, status }: UpdateUserDto, actorId: string): Promise<User> {
    const user = await this.withAdministratorsLock(async (tx) => {
      if (!(await tx.user.findUnique({ where: { id }, select: { id: true } }))) {
        throw new NotFoundException('Usuário não encontrado.');
      }
      const updated = await tx.user.update({ where: { id }, data: { role, status } });
      const administrators = await tx.user.count({
        where: { role: 'ADMINISTRATOR', status: 'ACTIVE' },
      });
      if (administrators === 0) {
        throw new ConflictException('É preciso manter ao menos um administrador ativo.');
      }
      if (updated.status === 'DISABLED') await revokeSessions(tx, { userId: id });
      return updated;
    });
    this.logger.log(`Usuário ${id} alterado para ${user.role}/${user.status} por ${actorId}`);
    return user;
  }

  /** Mantém a sessão atual e encerra as demais. */
  async changePassword(
    user: User,
    sessionId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    if (!(await this.passwords.verify(user.passwordHash, currentPassword))) {
      throw new BadRequestException('A senha atual está incorreta.');
    }
    const passwordHash = await this.passwords.hash(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await revokeSessions(tx, { userId: user.id, id: { not: sessionId } });
    });
  }

  private withAdministratorsLock<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ADMINISTRATORS_LOCK})`;
      return work(tx);
    });
  }
}

async function revokeSessions(
  tx: Prisma.TransactionClient,
  where: Prisma.RefreshSessionWhereInput,
): Promise<void> {
  await tx.refreshSession.updateMany({
    where: { ...where, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
