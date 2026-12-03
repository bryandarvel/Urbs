---
name: database-migrations
description: Planeja, implementa e revisa migrações Alembic no Urbs, incluindo preenchimento de dados legados e verificação em PostgreSQL.
metadata:
  origin: ECC
---

# Migrações Alembic no Urbs

- Leia a migração que originou os dados e consulte a proposta em `docs/TAREFAS-PESSOA-B.md` quando a alteração afetar a análise.
- Crie uma revisão incremental. Ao tornar obrigatório um vínculo em tabela com dados, adicione o campo, preencha as linhas antigas e valide as restrições antes de exigir o campo.
- Aplique a revisão a um esquema vazio e a um esquema na revisão anterior com dados sintéticos representativos. Verifique também as FKs, o RLS e o isolamento das tabelas no PostgreSQL. SQLite ajuda na regressão local e PostgreSQL cobre bloqueios e DDL do ambiente alvo.
- Gere o SQL offline com `python -m alembic upgrade head --sql`. Para executar os testes com PostgreSQL, configure `URBS_TEST_POSTGRES_URL` de um banco de teste e siga o README.
- Se houver caminho de downgrade, verifique em ambiente descartável e informe quais informações novas seriam descartadas. Para tabelas que já têm volume representativo, avalie duração e bloqueios antes do deploy.

Adaptação de database-migrations do ECC sob licença MIT. Consulte a revisão e a licença no Skills.md.
