# 0001: Monólito modular com worker separado

**Status:** aceita (Fase 1)

## Contexto

As verificações HTTP são lentas, imprevisíveis e acessam endereços informados por usuários. Executá-las no processo da API prejudicaria as requisições e ampliaria o impacto de uma falha de segurança. Microsserviços, por outro lado, trariam um custo de operação sem ganho neste escopo.

## Decisão

- Um monólito modular em NestJS, com dois processos: `apps/api` (REST) e `apps/worker` (agendamento e filas).
- O que os dois processos usam fica em `packages/backend`: configuração, logs, Prisma, Redis e health checks.
- `packages/shared` contém só contratos sem dependências de runtime, porque também é usado pela interface web.

`packages/backend` não aparece na estrutura da seção 5 da especificação. Ele foi incluído porque a API e o worker precisam do mesmo schema e do mesmo cliente do banco. Sem ele, um app teria de importar o código do outro ou manter uma cópia.

## Consequências

- API e worker compartilham o schema e são publicados juntos.
- Cada processo pode ser escalado e isolado na rede de forma independente.
