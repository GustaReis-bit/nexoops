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
```

- A restrição `users_email_lowercase` impede contas duplicadas que diferem só por maiúsculas. Ela foi escrita à mão na migration, porque o Prisma não representa `CHECK` no schema.
- O papel padrão é o de menor privilégio.
- Migrations já aplicadas não são editadas. Para mudar o schema, rode `pnpm db:migrate --name <descricao>`.
