import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { RateLimit } from '../common/rate-limit.guard.js';
import { toUserDto } from '../users/users.dto.js';
import { ACCESS_TOKEN_TTL_SECONDS, AccessTokenService } from './access-token.service.js';
import { CurrentSession, Public } from './auth.decorators.js';
import { AuthDto, LoginDto, RegisterDto, SetupStatusDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { type ActiveSession, type IssuedSession, SessionsService } from './sessions.service.js';

export const REFRESH_COOKIE = 'nexoops_refresh';
export const REFRESH_COOKIE_OPTIONS = Symbol('REFRESH_COOKIE_OPTIONS');

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly accessTokens: AccessTokenService,
    @Inject(REFRESH_COOKIE_OPTIONS) private readonly cookieOptions: CookieOptions,
  ) {}

  @Get('setup')
  @Public(true)
  @ApiOperation({ summary: 'Informa se falta cadastrar o primeiro administrador' })
  @ApiOkResponse({ type: SetupStatusDto })
  async setup(): Promise<SetupStatusDto> {
    return { setupRequired: await this.auth.isSetupRequired() };
  }

  @Post('register')
  @Public(true)
  @RateLimit({ name: 'login', limit: 10, windowSeconds: 60 })
  @ApiOperation({ summary: 'Cadastra o primeiro administrador e inicia a sessão' })
  @ApiCreatedResponse({ type: AuthDto })
  @ApiForbiddenResponse({ description: 'Código de instalação inválido' })
  @ApiConflictResponse({ description: 'O cadastro inicial já foi concluído' })
  @ApiTooManyRequestsResponse()
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthDto> {
    return this.respond(await this.auth.register(dto), response);
  }

  @Post('login')
  @HttpCode(200)
  @Public(true)
  @RateLimit({ name: 'login', limit: 10, windowSeconds: 60 })
  @ApiOperation({ summary: 'Autentica e grava o refresh token em um cookie HttpOnly' })
  @ApiOkResponse({ type: AuthDto })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha inválidos' })
  @ApiTooManyRequestsResponse()
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthDto> {
    return this.respond(await this.auth.login(dto), response);
  }

  @Post('refresh')
  @HttpCode(200)
  @Public(true)
  @RateLimit({ name: 'refresh', limit: 60, windowSeconds: 60 })
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Troca o refresh token do cookie e emite um novo access token' })
  @ApiOkResponse({ type: AuthDto })
  @ApiUnauthorizedResponse({ description: 'Sessão ausente, expirada ou revogada' })
  @ApiTooManyRequestsResponse()
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthDto> {
    const token = (request.cookies as Record<string, unknown>)[REFRESH_COOKIE];
    const session = typeof token === 'string' ? await this.sessions.rotate(token) : null;
    if (!session) {
      response.clearCookie(REFRESH_COOKIE, this.cookieOptions);
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    return this.respond(session, response);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoga a sessão atual' })
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse()
  async logout(
    @CurrentSession() session: ActiveSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.revoke(session.id);
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions);
  }

  private async respond(session: IssuedSession, response: Response): Promise<AuthDto> {
    response.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.cookieOptions,
      expires: session.expiresAt,
    });
    return {
      accessToken: await this.accessTokens.sign(session.id),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: toUserDto(session.user),
    };
  }
}
