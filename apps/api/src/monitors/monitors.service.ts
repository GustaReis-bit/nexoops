import { isDeepStrictEqual } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { type Prisma, PrismaService } from '@nexoops/backend';
import { MONITOR_LIMITS } from '@nexoops/shared';
import { mergeHeaders, type MonitorHeader } from './monitor-headers.js';
import {
  type CreateMonitorDto,
  type ListMonitorsQueryDto,
  MONITOR_INCLUDE,
  type MonitorHeaderDto,
  type MonitorRecord,
  readHeaders,
  type UpdateMonitorDto,
} from './monitors.dto.js';

/** Chave do advisory lock que serializa a criação, para o limite total valer sob concorrência. */
const MONITOR_QUOTA_LOCK = 7_302;

/** Campos que definem o que é verificado. Mudar um deles invalida o estado atual. */
const PROBE_FIELDS = ['url', 'method', 'expectedStatuses', 'expectedText', 'headers'] as const;

@Injectable()
export class MonitorsService {
  private readonly logger = new Logger(MonitorsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListMonitorsQueryDto): Promise<{ items: MonitorRecord[]; total: number }> {
    const { page, pageSize, state, archived } = query;
    const search = query.search?.trim();
    const contains = { contains: search, mode: 'insensitive' } as const;
    const where: Prisma.MonitorWhereInput = {
      archivedAt: archived ? { not: null } : null,
      ...(state ? { currentState: state } : {}),
      ...(search ? { OR: [{ name: contains }, { url: contains }] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.monitor.findMany({
        where,
        include: MONITOR_INCLUDE,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.monitor.count({ where }),
    ]);
    return { items, total };
  }

  async get(id: string): Promise<MonitorRecord> {
    return found(await this.prisma.monitor.findUnique({ where: { id }, include: MONITOR_INCLUDE }));
  }

  async create(dto: CreateMonitorDto, actorId: string): Promise<MonitorRecord> {
    const { headers = [], expectedStatuses, isActive = true, ...fields } = dto;
    assertTextAllowed(fields);
    const data = {
      ...fields,
      expectedStatuses: sorted(expectedStatuses),
      headers: toJson(resolveHeaders(headers, [])),
      isActive,
      currentState: isActive ? 'UNKNOWN' : 'PAUSED',
      createdById: actorId,
    } as const;

    const monitor = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${MONITOR_QUOTA_LOCK})`;
      if ((await tx.monitor.count({ where: { archivedAt: null } })) >= MONITOR_LIMITS.total) {
        throw new ConflictException(
          `O limite de ${MONITOR_LIMITS.total} monitores foi atingido. Arquive algum para criar outro.`,
        );
      }
      return tx.monitor.create({ data, include: MONITOR_INCLUDE });
    });
    // URL e headers ficam fora do log, porque podem ser privados.
    this.logger.log(`Monitor ${monitor.id} criado por ${actorId}`);
    return monitor;
  }

  update(id: string, dto: UpdateMonitorDto, actorId: string): Promise<MonitorRecord> {
    return this.change(id, 'editado', actorId, (current) => {
      const { headers, expectedStatuses, ...fields } = dto;
      const next = {
        ...fields,
        ...(expectedStatuses ? { expectedStatuses: sorted(expectedStatuses) } : {}),
        ...(headers ? { headers: toJson(resolveHeaders(headers, readHeaders(current))) } : {}),
      };
      const merged = { ...current, ...next };
      assertTextAllowed(merged);

      const probeChanged = PROBE_FIELDS.some(
        (field) => !isDeepStrictEqual(merged[field], current[field]),
      );
      return current.isActive && probeChanged ? { ...next, currentState: 'UNKNOWN' } : next;
    });
  }

  pause(id: string, actorId: string): Promise<MonitorRecord> {
    return this.change(id, 'pausado', actorId, ({ isActive }) =>
      isActive ? { isActive: false, currentState: 'PAUSED' } : null,
    );
  }

  /** O estado anterior à pausa está velho, então o monitor volta sem estado conhecido. */
  resume(id: string, actorId: string): Promise<MonitorRecord> {
    return this.change(id, 'retomado', actorId, ({ isActive }) =>
      isActive ? null : { isActive: true, currentState: 'UNKNOWN' },
    );
  }

  archive(id: string, actorId: string): Promise<MonitorRecord> {
    return this.change(id, 'arquivado', actorId, () => ({
      isActive: false,
      currentState: 'PAUSED',
      archivedAt: new Date(),
    }));
  }

  /**
   * Trava a linha, calcula a mudança sobre o valor atual e grava. Sem mudança (null), só devolve o
   * monitor, de modo que repetir uma pausa ou uma retomada não tem efeito.
   */
  private async change(
    id: string,
    action: string,
    actorId: string,
    compute: (current: MonitorRecord) => Prisma.MonitorUpdateInput | null,
  ): Promise<MonitorRecord> {
    const { monitor, changed } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM monitors WHERE id = ${id}::uuid FOR UPDATE`;
      const current = found(
        await tx.monitor.findUnique({ where: { id }, include: MONITOR_INCLUDE }),
      );
      if (current.archivedAt) {
        throw new ConflictException('Um monitor arquivado não pode ser alterado.');
      }
      const data = compute(current);
      if (!data) return { monitor: current, changed: false };
      const updated = await tx.monitor.update({ where: { id }, data, include: MONITOR_INCLUDE });
      return { monitor: updated, changed: true };
    });
    if (changed) this.logger.log(`Monitor ${id} ${action} por ${actorId}`);
    return monitor;
  }
}

function found(monitor: MonitorRecord | null): MonitorRecord {
  if (!monitor) throw new NotFoundException('Monitor não encontrado.');
  return monitor;
}

function assertTextAllowed({
  method,
  expectedText,
}: Pick<CreateMonitorDto, 'method' | 'expectedText'>): void {
  if (method === 'HEAD' && expectedText) {
    throw new BadRequestException('O texto esperado exige GET: respostas a HEAD não têm corpo.');
  }
}

function resolveHeaders(inputs: MonitorHeaderDto[], saved: MonitorHeader[]): MonitorHeader[] {
  const result = mergeHeaders(inputs, saved);
  if ('missing' in result) {
    throw new BadRequestException(`Informe o valor do header ${result.missing}.`);
  }
  return result.headers;
}

const sorted = (statuses: number[]) => [...statuses].sort((a, b) => a - b);

const toJson = (headers: MonitorHeader[]) => headers as unknown as Prisma.InputJsonArray;
