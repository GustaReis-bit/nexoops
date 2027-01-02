import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { MonitorMethod, MonitorState, normalizeTargetUrl, type Prisma } from '@nexoops/backend';
import {
  type CreateMonitorRequest,
  MONITOR_LIMITS,
  type MonitorHeaderInput,
  type MonitorResponse,
  type PaginatedResponse,
  type UpdateMonitorRequest,
} from '@nexoops/shared';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../common/pagination.dto.js';
import { IsDisplayName, IsPresent, transformString } from '../common/validators.js';
import { findHeadersProblem, type MonitorHeader } from './monitor-headers.js';

const LIMITS = MONITOR_LIMITS;

/** Aplica uma função que devolve a mensagem do problema, ou null quando o valor é válido. */
const HasNoProblem = (name: string, findProblem: (value: unknown) => string | null) =>
  ValidateBy({
    name,
    validator: {
      validate: (value) => findProblem(value) === null,
      defaultMessage: (args) => findProblem(args?.value) ?? '',
    },
  });

/** Normaliza antes de medir, porque acentos e espaços ficam maiores depois de codificados. */
const IsTargetUrl = () =>
  applyDecorators(
    transformString((value) => {
      try {
        return normalizeTargetUrl(value);
      } catch {
        return value;
      }
    }),
    HasNoProblem('isTargetUrl', (value) => {
      if (typeof value !== 'string') return 'Informe a URL.';
      if (value.length > LIMITS.urlLength) {
        return `A URL deve ter no máximo ${LIMITS.urlLength} caracteres.`;
      }
      try {
        normalizeTargetUrl(value);
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : 'A URL é inválida.';
      }
    }),
  );

/** Aceita null. O byte nulo é recusado porque o PostgreSQL não o armazena. */
const IsNullableText = (label: string, maxLength: number) =>
  applyDecorators(
    ValidateIf((_, value: unknown) => value !== null),
    IsString({ message: `${label} deve ser um texto.` }),
    MaxLength(maxLength, { message: `${label} deve ter no máximo ${maxLength} caracteres.` }),
    Matches(/^[^\0]*$/, { message: `${label} tem caracteres inválidos.` }),
  );

const IsIntBetween = (label: string, { min, max }: { min: number; max: number }) => {
  const message = `${label} deve ser um número inteiro de ${min} a ${max}.`;
  return applyDecorators(IsInt({ message }), Min(min, { message }), Max(max, { message }));
};

const STATUS_MESSAGE = 'Os status esperados devem ser números inteiros de 200 a 599.';

export class MonitorHeaderDto implements MonitorHeaderInput {
  @ApiProperty({ type: String, maxLength: LIMITS.headerNameLength })
  name!: string;

  @ApiPropertyOptional({
    type: String,
    maxLength: LIMITS.headerValueLength,
    description: 'Obrigatório em header novo. Ausente na edição, mantém o valor salvo.',
  })
  value?: string;
}

export class CreateMonitorDto implements Partial<CreateMonitorRequest> {
  @ApiProperty({ type: String, maxLength: LIMITS.nameLength })
  @IsDisplayName()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: LIMITS.descriptionLength })
  @IsPresent()
  @transformString((value) => value.trim() || null)
  @IsNullableText('A descrição', LIMITS.descriptionLength)
  description?: string | null;

  @ApiProperty({
    type: String,
    format: 'uri',
    maxLength: LIMITS.urlLength,
    example: 'https://api.example.com/health',
  })
  @IsTargetUrl()
  url!: string;

  @ApiProperty({ enum: MonitorMethod })
  @IsEnum(MonitorMethod, { message: 'O método deve ser GET ou HEAD.' })
  method!: MonitorMethod;

  @ApiProperty({
    type: 'integer',
    minimum: LIMITS.intervalSeconds.min,
    maximum: LIMITS.intervalSeconds.max,
    example: LIMITS.intervalSeconds.default,
  })
  @IsIntBetween('O intervalo, em segundos,', LIMITS.intervalSeconds)
  intervalSeconds!: number;

  @ApiProperty({
    type: 'integer',
    minimum: LIMITS.timeoutMs.min,
    maximum: LIMITS.timeoutMs.max,
    example: LIMITS.timeoutMs.default,
  })
  @IsIntBetween('O timeout, em milissegundos,', LIMITS.timeoutMs)
  timeoutMs!: number;

  @ApiProperty({
    type: 'array',
    items: { type: 'integer', minimum: 200, maximum: 599 },
    minItems: 1,
    maxItems: LIMITS.expectedStatuses,
    example: [200],
  })
  @IsArray({ message: 'Os status esperados devem ser uma lista.' })
  @ArrayMinSize(1, { message: 'Informe ao menos um status esperado.' })
  @ArrayMaxSize(LIMITS.expectedStatuses, {
    message: `Informe no máximo ${LIMITS.expectedStatuses} status esperados.`,
  })
  @ArrayUnique({ message: 'Há status esperados repetidos.' })
  @IsInt({ each: true, message: STATUS_MESSAGE })
  @Min(200, { each: true, message: STATUS_MESSAGE })
  @Max(599, { each: true, message: STATUS_MESSAGE })
  expectedStatuses!: number[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: LIMITS.expectedTextLength,
    description: 'Trecho que o corpo da resposta precisa conter. Não se aplica a HEAD.',
  })
  @IsPresent()
  @transformString((value) => value || null)
  @IsNullableText('O texto esperado', LIMITS.expectedTextLength)
  expectedText?: string | null;

  @ApiPropertyOptional({ type: [MonitorHeaderDto], maxItems: LIMITS.headers })
  @IsPresent()
  @HasNoProblem('areMonitorHeaders', findHeadersProblem)
  headers?: MonitorHeaderDto[];

  @ApiPropertyOptional({ type: Boolean, default: true, description: 'Falso cria já pausado.' })
  @IsPresent()
  @IsBoolean({ message: 'O campo ativo deve ser verdadeiro ou falso.' })
  isActive?: boolean;
}

/** Edição parcial. Pausar e retomar têm rotas próprias. */
export class UpdateMonitorDto
  extends PartialType(OmitType(CreateMonitorDto, ['isActive']), { skipNullProperties: false })
  implements UpdateMonitorRequest {}

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListMonitorsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, maxLength: 120, description: 'Parte do nome ou da URL' })
  @IsPresent()
  @IsNullableText('A busca', 120)
  search?: string;

  @ApiPropertyOptional({ enum: MonitorState })
  @IsPresent()
  @IsEnum(MonitorState, { message: 'O estado informado não existe.' })
  state?: MonitorState;

  @ApiPropertyOptional({ type: Boolean, default: false, description: 'Lista só os arquivados' })
  @Transform(toBoolean)
  @IsBoolean({ message: 'O filtro de arquivados deve ser true ou false.' })
  archived = false;
}

class MonitorCreatorDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;
}

export class MonitorDto implements MonitorResponse {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, format: 'uri' })
  url!: string;

  @ApiProperty({ enum: MonitorMethod })
  method!: MonitorMethod;

  @ApiProperty({ type: 'integer' })
  intervalSeconds!: number;

  @ApiProperty({ type: 'integer' })
  timeoutMs!: number;

  @ApiProperty({ type: 'array', items: { type: 'integer' } })
  expectedStatuses!: number[];

  @ApiProperty({ type: String, nullable: true })
  expectedText!: string | null;

  @ApiProperty({ type: [String], description: 'Só os nomes: os valores nunca são devolvidos' })
  headerNames!: string[];

  @ApiProperty({ type: Boolean })
  isActive!: boolean;

  @ApiProperty({ enum: MonitorState })
  currentState!: MonitorState;

  @ApiProperty({ type: MonitorCreatorDto })
  createdBy!: MonitorCreatorDto;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class MonitorPageDto implements PaginatedResponse<MonitorDto> {
  @ApiProperty({ type: [MonitorDto] })
  items!: MonitorDto[];

  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  page!: number;

  @ApiProperty({ type: 'integer' })
  pageSize!: number;
}

export const MONITOR_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.MonitorInclude;

export type MonitorRecord = Prisma.MonitorGetPayload<{ include: typeof MONITOR_INCLUDE }>;

/** Campo a campo, para que um campo novo na tabela nunca vaze sozinho na resposta. */
export function toMonitorDto(monitor: MonitorRecord): MonitorDto {
  return {
    id: monitor.id,
    name: monitor.name,
    description: monitor.description,
    url: monitor.url,
    method: monitor.method,
    intervalSeconds: monitor.intervalSeconds,
    timeoutMs: monitor.timeoutMs,
    expectedStatuses: monitor.expectedStatuses,
    expectedText: monitor.expectedText,
    headerNames: readHeaders(monitor).map(({ name }) => name),
    isActive: monitor.isActive,
    currentState: monitor.currentState,
    createdBy: { id: monitor.createdBy.id, name: monitor.createdBy.name },
    archivedAt: monitor.archivedAt?.toISOString() ?? null,
    createdAt: monitor.createdAt.toISOString(),
    updatedAt: monitor.updatedAt.toISOString(),
  };
}

/** A coluna só é escrita por esta API, já validada. */
export function readHeaders(monitor: { headers: Prisma.JsonValue }): MonitorHeader[] {
  return monitor.headers as unknown as MonitorHeader[];
}
