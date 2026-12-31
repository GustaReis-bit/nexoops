import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadDotEnv, parseEnv } from '@nexoops/backend';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { apiEnvSchema } from './config/env.js';

loadDotEnv();
const env = parseEnv(apiEnvSchema);
const app = await NestFactory.create(AppModule.forRoot(env), { bufferLogs: true });
configureApp(app, env);
await app.listen(env.API_PORT);
