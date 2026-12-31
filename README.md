# NexoOps

Plataforma de monitoramento de disponibilidade e desempenho de APIs HTTP/HTTPS.

> Projeto demonstrativo de portfólio. Não é um serviço de monitoramento crítico pronto para produção.

**Situação:** Fase 1 de 9 (Fundação) concluída. O ambiente sobe completo, com API, worker, interface, banco e fila. Login, monitores e verificações ainda não existem.

## Stack

| Camada     | Tecnologia                                              |
| ---------- | ------------------------------------------------------- |
| Interface  | React, TypeScript, Vite, Tailwind CSS                   |
| API        | NestJS, Swagger                                         |
| Worker     | NestJS, BullMQ                                          |
| Dados      | PostgreSQL, Prisma, Redis                               |
| Testes     | Jest, Supertest, Testing Library (Playwright na Fase 9) |
| Infra e CI | Docker Compose, GitHub Actions                          |

## Executar com Docker

Requer Docker com Compose v2.

```bash
cp .env.example .env   # troque as senhas
docker compose up --build --wait
```

| Endereço                           | Conteúdo         |
| ---------------------------------- | ---------------- |
| http://localhost:8080              | Interface web    |
| http://localhost:3000/docs         | Swagger          |
| http://localhost:3000/health/ready | Readiness da API |

Para ver a detecção de falhas, rode `docker compose stop redis`, observe a interface e depois `docker compose start redis`.

## Desenvolver

Requer Node.js 22.22 ou superior (24 recomendado) e pnpm 10.

```bash
pnpm install
cp .env.example .env   # repita as mesmas senhas nas URLs de conexão
pnpm infra:up          # só PostgreSQL e Redis, publicados em localhost
pnpm build:packages
pnpm db:deploy
pnpm dev               # interface em http://localhost:5173
```

| Comando                         | Função                                                |
| ------------------------------- | ----------------------------------------------------- |
| `pnpm lint` / `pnpm format`     | ESLint e Prettier                                     |
| `pnpm typecheck`                | Checagem de tipos                                     |
| `pnpm test`                     | Testes unitários e de HTTP, sem dependências externas |
| `pnpm test:integration`         | Testes com PostgreSQL e Redis reais                   |
| `pnpm build`                    | Build de todos os pacotes                             |
| `pnpm db:migrate --name <nome>` | Cria e aplica uma migration                           |

## Variáveis de ambiente

| Variável                              | Uso                                             | Padrão                  |
| ------------------------------------- | ----------------------------------------------- | ----------------------- |
| `POSTGRES_USER`, `POSTGRES_DB`        | Container do PostgreSQL                         | `nexoops`               |
| `POSTGRES_PASSWORD`, `REDIS_PASSWORD` | Senhas dos containers                           | obrigatórias            |
| `DATABASE_URL`, `REDIS_URL`           | Conexões fora do Docker                         | obrigatórias            |
| `LOG_LEVEL`                           | Nível de log                                    | `info`                  |
| `API_PORT`, `WORKER_PORT`             | Portas HTTP; a do worker serve só health checks | `3000`, `3001`          |
| `WEB_ORIGIN`                          | Única origem aceita pelo CORS                   | `http://localhost:5173` |
| `SWAGGER_ENABLED`                     | Publica o Swagger em `/docs`                    | `true`                  |

## Estrutura

```text
apps/api          API REST
apps/worker       Agendamento e filas
apps/web          Interface React
packages/backend  Base comum da API e do worker: banco, Redis, configuração, logs
packages/shared   Contratos usados também pela interface
infrastructure    Dockerfile e nginx
docs              Arquitetura, banco e decisões
```

## Documentação

- [Arquitetura](docs/architecture/visao-geral.md)
- [Banco de dados](docs/database/modelo.md)
- Decisões: [monólito modular](docs/decisions/0001-monolito-modular-com-worker.md), [filas](docs/decisions/0002-filas-com-bullmq.md) e [proteção contra SSRF](docs/decisions/0003-protecao-contra-ssrf.md)

## Limitações conhecidas

- Ainda sem autenticação e rate limiting (Fase 2). As portas são publicadas só em `localhost`.
- O ambiente local não usa HTTPS.
