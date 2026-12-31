import { STATUS_CODES } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ApiErrorResponse } from '@nexoops/shared';
import type { Request, Response } from 'express';

/** Converte qualquer erro no formato único da API. Erros inesperados não expõem detalhes. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const statusCode = resolveStatus(exception);

    if (statusCode >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : 'Exceção não identificada');
    }
    if (response.headersSent) {
      response.end();
      return;
    }

    const messages = resolveMessages(exception, statusCode);
    const body: ApiErrorResponse = {
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message: Array.isArray(messages) ? 'Os dados enviados são inválidos.' : messages,
      ...(Array.isArray(messages) ? { details: messages } : {}),
      requestId: http.getRequest<Request & { id: string }>().id,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }
}

function resolveStatus(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  // Erros do body-parser (JSON malformado, corpo grande demais) trazem o status 4xx no objeto.
  if (exception instanceof Error && 'status' in exception) {
    const { status } = exception;
    if (typeof status === 'number' && status >= 400 && status < 500) return status;
  }
  return 500;
}

function resolveMessages(exception: unknown, statusCode: number): string | string[] {
  if (statusCode >= 500) return 'Erro interno. Informe o requestId ao suporte.';
  if (!(exception instanceof HttpException)) return 'Não foi possível processar a requisição.';

  const payload = exception.getResponse();
  if (typeof payload === 'object' && 'message' in payload) {
    const { message } = payload;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.map(String);
  }
  return exception.message;
}
