# Banco de dados

PostgreSQL 18 com Prisma. O schema fica em `packages/backend/prisma/schema.prisma`. Cada tabela entra na fase do módulo que a utiliza.

```mermaid
erDiagram
  users {
    uuid id PK "UUID v7"
    varchar name
    varchar email UK "sempre em minúsculas"
    varchar password_hash
    user_role role "padrão VIEWER"
    user_status status "padrão ACTIVE"
    timestamptz created_at
    timestamptz updated_at
  }
  refresh_sessions {
    uuid id PK "UUID v7"
    uuid user_id FK
    char token_hash "SHA-256 do segredo atual"
    char previous_token_hash "tolerância de 10 s"
    timestamptz rotated_at
    timestamptz expires_at
    timestamptz revoked_at
    timestamptz created_at
  }
  monitors {
    uuid id PK "UUID v7"
    varchar name
    varchar description "opcional"
    varchar url "normalizada"
    monitor_method method "GET ou HEAD"
    int interval_seconds
    int timeout_ms
    int_array expected_statuses
    varchar expected_text "opcional, só com GET"
    jsonb headers "lista de name e value"
    boolean is_active
    monitor_state current_state "padrão UNKNOWN"
    uuid created_by FK
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
  }
  users ||--o{ refresh_sessions : abre
  users ||--o{ monitors : cadastra
```

- A restrição `users_email_lowercase` impede contas duplicadas que diferem só por maiúsculas. Ela foi escrita à mão na migration, porque o Prisma não representa `CHECK` no schema.
- `refresh_sessions` tem uma linha por login. As sessões vencidas de um usuário são apagadas no próximo login dele.
- Em `monitors`, restrições `CHECK` garantem que `PAUSED` e `is_active = false` andem juntos, que um arquivado esteja inativo, que `HEAD` não tenha texto esperado, que o timeout caiba no intervalo e que haja ao menos um status esperado.
- Monitores são arquivados, não excluídos. Por isso, um usuário que cadastrou monitores não pode ser apagado do banco.
- O papel padrão é o de menor privilégio.
- Migrations já aplicadas não são editadas. Para mudar o schema, rode `pnpm db:migrate --name <descricao>`.
