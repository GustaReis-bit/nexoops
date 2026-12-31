import { type INestApplication, ValidationPipe } from '@nestjs/common';
import type { ExpressAdapter } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { REFRESH_COOKIE } from './auth/auth.controller.js';
import { AllExceptionsFilter } from './common/http-exception.filter.js';
import type { ApiEnv } from './config/env.js';

/** Configuração HTTP compartilhada entre o main e os testes. */
export function configureApp(app: INestApplication, env: ApiEnv): void {
  app.useLogger(app.get(Logger));
  (app.getHttpAdapter() as ExpressAdapter).set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(cookieParser());
  // As respostas têm tokens, dados pessoais ou estado do momento: nada deve ficar em cache.
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    exposedHeaders: ['x-request-id'],
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  if (env.SWAGGER_ENABLED) {
    const config = new DocumentBuilder()
      .setTitle('NexoOps API')
      .setDescription('Monitoramento de APIs HTTP/HTTPS. Projeto demonstrativo de portfólio.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .addCookieAuth(REFRESH_COOKIE)
      .build();
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
      jsonDocumentUrl: 'docs/openapi.json',
    });
  }
}
