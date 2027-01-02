import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentSession, Roles } from '../auth/auth.decorators.js';
import type { ActiveSession } from '../auth/sessions.service.js';
import {
  CreateMonitorDto,
  ListMonitorsQueryDto,
  MonitorDto,
  MonitorPageDto,
  toMonitorDto,
  UpdateMonitorDto,
} from './monitors.dto.js';
import { MonitorsService } from './monitors.service.js';

const ARCHIVED = { description: 'O monitor está arquivado' };

@ApiTags('monitors')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@Controller('monitors')
export class MonitorsController {
  constructor(private readonly monitors: MonitorsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os monitores, com filtros' })
  @ApiOkResponse({ type: MonitorPageDto })
  async list(@Query() query: ListMonitorsQueryDto): Promise<MonitorPageDto> {
    const { items, total } = await this.monitors.list(query);
    return { items: items.map(toMonitorDto), total, page: query.page, pageSize: query.pageSize };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalha um monitor' })
  @ApiOkResponse({ type: MonitorDto })
  @ApiNotFoundResponse()
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.get(id));
  }

  @Post()
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  @ApiOperation({ summary: 'Cadastra um monitor' })
  @ApiCreatedResponse({ type: MonitorDto })
  @ApiBadRequestResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse({ description: 'Limite de monitores atingido' })
  async create(
    @Body() dto: CreateMonitorDto,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.create(dto, user.id));
  }

  @Patch(':id')
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  @ApiOperation({ summary: 'Altera a configuração. A lista de headers é substituída por inteiro' })
  @ApiOkResponse({ type: MonitorDto })
  @ApiBadRequestResponse()
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse(ARCHIVED)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMonitorDto,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.update(id, dto, user.id));
  }

  @Post(':id/pause')
  @HttpCode(200)
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  @ApiOperation({ summary: 'Pausa as verificações' })
  @ApiOkResponse({ type: MonitorDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse(ARCHIVED)
  async pause(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.pause(id, user.id));
  }

  @Post(':id/resume')
  @HttpCode(200)
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  @ApiOperation({ summary: 'Retoma as verificações' })
  @ApiOkResponse({ type: MonitorDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse(ARCHIVED)
  async resume(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.resume(id, user.id));
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Roles(['ADMINISTRATOR', 'OPERATOR'])
  @ApiOperation({ summary: 'Arquiva o monitor em definitivo, mantendo o histórico' })
  @ApiOkResponse({ type: MonitorDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse(ARCHIVED)
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<MonitorDto> {
    return toMonitorDto(await this.monitors.archive(id, user.id));
  }
}
