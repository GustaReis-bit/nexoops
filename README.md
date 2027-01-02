# NexoOps

Plataforma de monitoramento de disponibilidade e desempenho de APIs HTTP/HTTPS.

> Projeto demonstrativo de portfólio. Não é um serviço de monitoramento crítico pronto para produção.

**Situação:** Fase 3 de 9 (Monitores) concluída. Já é possível cadastrar, editar, pausar e arquivar monitores. As verificações automáticas chegam na Fase 4; até lá, todo monitor ativo aparece como "Sem dados".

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
cp .env.example .env   # troque as senhas, o JWT_SECRET e o SETUP_TOKEN
docker compose up --build --wait
```

| Endereço                           | Conteúdo         |
| ---------------------------------- | ---------------- |
| http://localhost:8080              | Interface web    |
| http://localhost:3000/docs         | Swagger          |
| http://localhost:3000/health/ready | Readiness da API |

No primeiro acesso, abra a interface e siga o link **Criar o administrador**. O código de instalação pedido é o `SETUP_TOKEN` do `.env`. Os demais usuários são cadastrados pelo administrador, na tela Usuários.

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

| Variável                              | Uso                                                        | Padrão                  |
| ------------------------------------- | ---------------------------------------------------------- | ----------------------- |
| `POSTGRES_USER`, `POSTGRES_DB`        | Container do PostgreSQL                                    | `nexoops`               |
| `POSTGRES_PASSWORD`, `REDIS_PASSWORD` | Senhas dos containers                                      | obrigatórias            |
| `DATABASE_URL`, `REDIS_URL`           | Conexões fora do Docker                                    | obrigatórias            |
| `JWT_SECRET`                          | Assina os access tokens; mínimo de 32 caracteres           | obrigatória             |
| `SETUP_TOKEN`                         | Código para criar o primeiro administrador; vazio desativa | vazio                   |
| `LOG_LEVEL`                           | Nível de log                                               | `info`                  |
| `API_PORT`, `WORKER_PORT`             | Portas HTTP; a do worker serve só health checks            | `3000`, `3001`          |
| `WEB_ORIGIN`                          | Única origem aceita pelo CORS                              | `http://localhost:5173` |
| `TRUST_PROXY_HOPS`                    | Quantos proxies confiáveis há na frente da API             | `0`                     |
| `SWAGGER_ENABLED`                     | Publica o Swagger em `/docs`                               | `true`                  |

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
- Decisões: [monólito modular](docs/decisions/0001-monolito-modular-com-worker.md), [filas](docs/decisions/0002-filas-com-bullmq.md), [proteção contra SSRF](docs/decisions/0003-protecao-contra-ssrf.md), [sessões e papéis](docs/decisions/0004-sessoes-e-papeis.md) e [cadastro de monitores](docs/decisions/0005-cadastro-de-monitores.md)

## Limitações conhecidas

- Os monitores ainda não são verificados: nenhuma requisição sai do NexoOps antes da Fase 4.
- Não é possível monitorar endpoints que exigem autenticação, porque o NexoOps não guarda credenciais.
- A instalação aceita até 50 monitores não arquivados.
- Não há recuperação de senha por e-mail: o envio de e-mails chega na Fase 7.
- As ações administrativas vão só para o log. A tabela de auditoria ainda não existe.
- O rate limiting é por IP e não detém um ataque distribuído.
- As portas são publicadas só em `localhost`.
- O ambiente local não usa HTTPS.
