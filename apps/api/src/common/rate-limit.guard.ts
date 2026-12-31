import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RedisService } from '@nexoops/backend';
import type { Request, Response } from 'express';

export interface RateLimitOptions {
  /** Rotas com o mesmo nome dividem o mesmo contador. */
  name: string;
  limit: number;
  windowSeconds: number;
}

/** Limita as requisições por IP em uma janela fixa. */
export const RateLimit = Reflector.createDecorator<RateLimitOptions>();

/** Os contadores ficam no Redis para valer entre reinícios e entre réplicas da API. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.get(RateLimit, context.getHandler());
    if (!options) return true;

    const http = context.switchToHttp();
    const ip = http.getRequest<Request>().ip ?? 'desconhecido';
    const { count, retryAfter } = await this.hit(
      `nexoops:rate-limit:${options.name}:${ip}`,
      options.windowSeconds,
    );
    if (count <= options.limit) return true;

    http.getResponse<Response>().setHeader('Retry-After', retryAfter);
    throw new HttpException(
      `Muitas tentativas. Tente novamente em ${retryAfter} segundos.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  /** Sem Redis a rota responde 503: liberar sem contar abriria espaço para força bruta. */
  private async hit(
    key: string,
    windowSeconds: number,
  ): Promise<{ count: number; retryAfter: number }> {
    try {
      const results = await this.redis.client
        .multi()
        .incr(key)
        .expire(key, windowSeconds, 'NX')
        .ttl(key)
        .exec();
      const [count, , ttl] = (results ?? []).map(([error, value]) => {
        if (error) throw error;
        return Number(value);
      });
      if (count === undefined || ttl === undefined) throw new Error('resposta incompleta');
      return { count, retryAfter: Math.max(ttl, 1) };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'erro desconhecido';
      this.logger.error(`Rate limiting indisponível: ${reason}`);
      throw new ServiceUnavailableException();
    }
  }
}
