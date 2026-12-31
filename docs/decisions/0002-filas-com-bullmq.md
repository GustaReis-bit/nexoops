# 0002: Filas com Redis e BullMQ

**Status:** aceita (Fase 1)

## Decisão

- BullMQ sobre Redis para agendamento, retries e execução assíncrona.
- O Redis usa `noeviction`, exigência do BullMQ, e persistência AOF.
- O PostgreSQL é a fonte da verdade. O conteúdo do Redis pode ser reconstruído.
- O worker agenda um job `heartbeat` a cada 15 segundos. O readiness do worker só responde "ok" se um heartbeat foi processado nos últimos 45 segundos, o que prova o ciclo completo de agendamento, fila e execução.

## Consequências

- O BullMQ entrega cada job ao menos uma vez. Todo processador precisa ser idempotente.
- Com várias réplicas do worker, o heartbeat indica que a fila é processada por alguma delas, não por cada uma.
