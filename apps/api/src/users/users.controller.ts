import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentSession, Roles } from '../auth/auth.decorators.js';
import type { ActiveSession } from '../auth/sessions.service.js';
import { PaginationQueryDto } from '../common/pagination.dto.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import {
  ChangePasswordDto,
  CreateUserDto,
  toUserDto,
  UpdateUserDto,
  UserDto,
  UserPageDto,
} from './users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Perfil do usuário autenticado' })
  @ApiOkResponse({ type: UserDto })
  me(@CurrentSession() { user }: ActiveSession): UserDto {
    return toUserDto(user);
  }

  @Put('me/password')
  @HttpCode(204)
  @RateLimit({ name: 'password', limit: 10, windowSeconds: 60 })
  @ApiOperation({ summary: 'Altera a própria senha e encerra as outras sessões' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Senha atual incorreta ou nova senha inválida' })
  @ApiTooManyRequestsResponse()
  async changePassword(
    @CurrentSession() session: ActiveSession,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.users.changePassword(session.user, session.id, dto);
  }

  @Get()
  @Roles(['ADMINISTRATOR'])
  @ApiOperation({ summary: 'Lista os usuários' })
  @ApiOkResponse({ type: UserPageDto })
  @ApiForbiddenResponse()
  async list(@Query() query: PaginationQueryDto): Promise<UserPageDto> {
    const { items, total } = await this.users.list(query);
    return { items: items.map(toUserDto), total, page: query.page, pageSize: query.pageSize };
  }

  @Post()
  @Roles(['ADMINISTRATOR'])
  @ApiOperation({ summary: 'Cadastra um usuário com senha provisória' })
  @ApiCreatedResponse({ type: UserDto })
  @ApiForbiddenResponse()
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  async create(
    @Body() dto: CreateUserDto,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<UserDto> {
    return toUserDto(await this.users.create(dto, user.id));
  }

  @Patch(':id')
  @Roles(['ADMINISTRATOR'])
  @ApiOperation({ summary: 'Altera o papel ou a situação de um usuário' })
  @ApiOkResponse({ type: UserDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Não restaria nenhum administrador ativo' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentSession() { user }: ActiveSession,
  ): Promise<UserDto> {
    return toUserDto(await this.users.update(id, dto, user.id));
  }
}
