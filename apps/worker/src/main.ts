import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadDotEnv, parseEnv } from '@nexoops/backend';
import { Logger } from 'nestjs-pino';
import { workerEnvSchema } from './config/env.js';
import { WorkerModule } from './worker.module.js';

loadDotEnv();
const env = parseEnv(workerEnvSchema);
const app = await NestFactory.create(WorkerModule.forRoot(env), { bufferLogs: true });
app.useLogger(app.get(Logger));
// Em SIGTERM, o @nestjs/bullmq espera os jobs ativos antes de fechar as conexões.
app.enableShutdownHooks();
await app.listen(env.WORKER_PORT);
