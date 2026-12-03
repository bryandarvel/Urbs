---
name: postgres-patterns
description: Aplica padrões de schema, índices, transações e RLS do PostgreSQL às consultas e à fila de processamento do Urbs.
metadata:
  origin: ECC
---

# PostgreSQL no Urbs

- Comece pela consulta e pelo volume esperado. Use a PK composta do histórico para buscar a última tentativa por captura e confira índices parciais contra o mesmo predicado usado na busca.
- Revise a unidade de concorrência. Agendamento, reivindicação e publicação precisam coordenar o mesmo registro de captura. Mantenha leitura do Storage e inferência fora da transação. Revalide a tentativa vigente após obter o bloqueio.
- Ligue a publicação à tentativa da própria captura com FK composta. Mantenha a projeção única por captura para preservar as cardinalidades do mapa e dos indicadores.
- Verifique RLS e permissões no Supabase. Os papéis da API são geridos pela FastAPI. Confira que novas tabelas privadas seguem o isolamento e que acessos comuns pelo cliente continuam sem permissão.
- Use EXPLAIN com dados de teste para justificar índices no detalhe, no mapa, nos indicadores e na busca de trabalho. Registre os planos caso eles sustentem uma mudança.

Adaptação de postgres-patterns do ECC sob licença MIT. Consulte a revisão e a licença no Skills.md.
