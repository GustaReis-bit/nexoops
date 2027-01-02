# Arquitetura

Estado ao fim da Fase 3. As linhas tracejadas são da Fase 4.

```mermaid
flowchart LR
  navegador([Navegador]) --> web["web (nginx)"]
  web -- "/api/*" --> api["api (NestJS)"]
  api --> pg[(PostgreSQL)]
  api --> redis[(Redis)]
  worker["worker (NestJS + BullMQ)"] --> pg
  worker <--> redis
  worker -. verificações .-> alvo([Endpoint monitorado])
```

| Rede no Compose | Participantes                | Acesso à internet |
| --------------- | ---------------------------- | ----------------- |
| `data`          | postgres, redis, api, worker | Não               |
| `frontend`      | web, api                     | Sim               |
| `egress`        | worker                       | Sim               |

## Convenções

- **Health checks:** `/health/live` diz se o processo responde. `/health/ready` checa as dependências e devolve 503 quando alguma falha. O motivo da falha vai só para o log.
- **Request ID:** toda resposta traz `x-request-id`, repetido nos logs e no corpo dos erros. Um ID recebido só é aceito se tiver formato seguro.
- **Logs:** JSON estruturado. Headers, cookies, corpo e query string nunca são registrados.
- **Erros:** formato único, definido em `ApiErrorResponse` (`packages/shared`).
- **Acesso:** toda rota exige login, exceto as marcadas com `@Public`. `@Roles` restringe por papel. Veja a [decisão 0004](../decisions/0004-sessoes-e-papeis.md).
- **Rate limiting:** por IP, com contadores no Redis. Sem Redis, as rotas limitadas respondem 503.
- **Cache:** toda resposta da API leva `Cache-Control: no-store`.
- **Configuração:** validada na inicialização. O processo não sobe com variáveis inválidas, e o erro não mostra os valores.
- **Desligamento:** em SIGTERM, o worker espera os jobs ativos antes de fechar as conexões.
