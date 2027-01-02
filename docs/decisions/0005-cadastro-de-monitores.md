# 0005: Cadastro de monitores

**Status:** aceita (Fase 3)

## Decisão

- **Headers:** a especificação pede headers opcionais (3.2) e proíbe guardar headers de autenticação (6.1). O cadastro recusa nomes e valores que parecem credenciais e os headers controlados pelo cliente HTTP, como `Host`. A API devolve só os nomes. Na edição, um header enviado sem valor mantém o que está salvo.
- **Estados:** um monitor nasce `UNKNOWN`. Pausar leva a `PAUSED`, e retomar volta a `UNKNOWN`, porque o estado anterior está velho. Mudar URL, método, status, texto ou headers também descarta o estado. `UP`, `DOWN` e `DEGRADED` só serão definidos pelas verificações.
- **Arquivar:** é definitivo. O registro fica no banco, somente leitura, e sai da listagem padrão e do limite total.
- **Limites:** até 50 monitores não arquivados, intervalo de 60 s a 24 h e timeout de 1 s a 30 s. O timeout máximo é menor que o intervalo mínimo, então uma verificação nunca alcança a seguinte.
- **Concorrência:** a criação é serializada com um advisory lock, para o limite valer com pedidos simultâneos. A edição trava a linha do monitor.
- **Redirects:** não são seguidos ([decisão 0003](0003-protecao-contra-ssrf.md)), então um status 3xx pode ser cadastrado como esperado.

## Rota além da especificação

| Rota                         | Acesso                   | Motivo                                            |
| ---------------------------- | ------------------------ | ------------------------------------------------- |
| `POST /monitors/:id/archive` | Administrador e Operador | A seção 3.2 pede arquivar, mas a 7 não traz rota. |

## Adiado

- **Limiares de falha e recuperação:** entram na Fase 5, com a regra de incidentes que os usa.
- **Critério de `DEGRADED`:** a especificação não o define. Será decidido junto com a máquina de estados, na Fase 5.

## Consequências

- Endpoints que exigem autenticação não podem ser monitorados.
- A detecção de credenciais é por padrão de nome e de valor. Ela evita enganos, mas não reconhece um segredo em um header de nome neutro. Por isso os valores nunca são devolvidos nem registrados em log.
- A URL é visível para todos os usuários autenticados. O formulário avisa para não incluir chaves nela.
