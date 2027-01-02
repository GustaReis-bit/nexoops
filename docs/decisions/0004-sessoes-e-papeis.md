# 0004: Sessões e papéis

**Status:** aceita (Fase 2)

## Decisão

- **Senhas:** Argon2id com os parâmetros mínimos da OWASP (19 MiB, 2 iterações).
- **Access token:** JWT de 15 minutos que identifica só a sessão. A interface o guarda em memória.
- **Refresh token:** valor aleatório em cookie `HttpOnly` e `SameSite=Strict`. O banco guarda só o hash. A sessão dura 7 dias a partir do login.
- **Rotação:** cada renovação troca o refresh token. Se um token já trocado reaparece, a sessão é revogada, porque isso indica roubo. Há 10 segundos de tolerância para respostas perdidas, como ao recarregar a página durante a troca.
- **Autorização:** a sessão e o usuário são lidos do banco a cada requisição. Logout, desativação e mudança de papel valem na hora.
- **Cadastro inicial:** `POST /auth/register` exige o `SETUP_TOKEN` e só funciona enquanto não há usuários. Depois, o administrador cadastra os demais.
- **Administradores:** sempre resta ao menos um ativo. As mudanças são serializadas com um advisory lock do PostgreSQL.

## Rotas além da especificação

| Rota                     | Acesso        | Motivo                                                |
| ------------------------ | ------------- | ----------------------------------------------------- |
| `GET /auth/setup`        | Público       | A tela de login oferece o cadastro inicial se preciso |
| `PUT /users/me/password` | Autenticado   | Alteração de senha (seção 3.1)                        |
| `GET /users`             | Administrador | Gerenciar usuários (seção 2.2)                        |
| `POST /users`            | Administrador | Gerenciar usuários (seção 2.2)                        |
| `PATCH /users/:id`       | Administrador | Papel e situação, em vez de exclusão                  |

## Consequências

- Cada requisição autenticada custa uma consulta por chave primária. É um preço baixo nesta escala.
- Usuários são desativados, não excluídos, para que incidentes e auditoria mantenham a autoria.
- O administrador define a senha provisória e a entrega por fora. Convite por e-mail depende da Fase 7.
- Dentro dos 10 segundos de tolerância, um token roubado ainda pode ser usado uma vez, mas a renovação seguinte do dono revoga a sessão.
