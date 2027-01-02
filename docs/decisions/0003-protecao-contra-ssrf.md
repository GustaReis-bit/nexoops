# 0003: Proteção contra SSRF

**Status:** política aceita. A validação do cadastro (itens 1, 6 e 7) foi implementada na Fase 3. A proteção na execução é da Fase 4, junto com o módulo `probe`.

Nenhuma URL informada por usuário é acessada até lá.

## Contexto

O worker fará requisições a endereços escolhidos por usuários. Sem proteção, um monitor poderia alcançar o Redis, o PostgreSQL, serviços da rede interna ou o endpoint de metadata do provedor de nuvem.

## Decisão

1. Aceitar só `http` e `https`, sem credenciais na URL.
2. Resolver o DNS e rejeitar o destino se **qualquer** IP retornado não for público, em IPv4, IPv6 ou IPv4 mapeado em IPv6.
3. Conectar exatamente ao IP validado, sem nova resolução. Validar o nome e deixar o cliente HTTP resolver de novo abriria espaço para DNS rebinding.
4. Não seguir redirects no MVP.
5. Limitar o tempo total, o tamanho da resposta e a concorrência.
6. Bloquear headers perigosos, como `Host`, e nunca enviar credenciais internas.
7. Validar no cadastro, para dar retorno rápido, e novamente em cada execução, que é a proteção de fato.

## O que o cadastro já faz

`normalizeTargetUrl`, em `packages/backend`, recusa outros esquemas, credenciais na URL, IPs que não são públicos, nomes sem ponto (como `redis`) e os sufixos `localhost`, `local`, `internal` e `home.arpa`. Ela normaliza antes de checar, então `http://127.1` e `http://2130706433` também são barrados.

O cadastro **não consulta o DNS**. Um nome público que aponta para um IP interno é aceito nele e precisa ser barrado na execução, com `isPublicAddress` sobre cada IP resolvido.

## O que o Docker Compose já faz

- PostgreSQL e Redis ficam em uma rede interna, sem acesso à internet e sem portas publicadas.
- O worker não participa da rede do frontend.
- Os containers da aplicação rodam sem root, sem capabilities e com o sistema de arquivos somente leitura.

## Risco restante

O worker precisa alcançar o PostgreSQL, o Redis e a internet, então a rede sozinha **não** impede SSRF contra os dois primeiros nem contra a rede do host. A validação na aplicação é obrigatória. No deploy público, somar um firewall de saída que bloqueie faixas privadas e metadata.
