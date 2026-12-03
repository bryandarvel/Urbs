# Skills e recursos do Urbs

O Codex encontra as skills do projeto em `.agents/skills/` e os perfis de agentes em `.codex/agents/`. Abra o repositório no Codex e peça uma skill pelo nome, como `$database-migrations`. Os comandos de instalação e verificação estão no [README](README.md).

## Backend, visão e qualidade

| Recurso | Quando usar | Exemplo no Urbs |
| --- | --- | --- |
| [`search-first`](.agents/skills/search-first/SKILL.md) | Comparar ferramentas, integrações e cotas antes de implementar | “Confirme a cota e as condições de uso de fotos do provedor de visão.” |
| [`api-design`](.agents/skills/api-design/SKILL.md) | Definir rotas e campos consumidos pelo frontend | “Revise o detalhe da captura para os estados pendente, falha e concluída.” |
| [`python-testing`](.agents/skills/python-testing/SKILL.md) | Implementar testes de domínio e integração com pytest | “Teste o reprocessamento após timeout no modelo.” |
| [`security-review`](.agents/skills/security-review/SKILL.md) | Revisar upload, permissões e tratamento de credenciais | “Confira a proteção da imagem privada para coletores de contas diferentes.” |
| [`verification-loop`](.agents/skills/verification-loop/SKILL.md) | Rodar verificações do repositório e revisar o diff | “Rode Ruff, Pyright e pytest. Registre a cobertura e os ambientes usados.” |
| [`avaliar-visao-urbana`](.agents/skills/avaliar-visao-urbana/SKILL.md) | Avaliar candidatos a modelo com a mesma amostra anotada | “Compare falsos positivos, falsos negativos, inconclusivos e falhas por categoria.” |
| [`database-migrations`](.agents/skills/database-migrations/SKILL.md) | Planejar e verificar migrações Alembic | “Confira o vínculo das linhas existentes com a tentativa 1 ao migrar de 0001 para 0002.” [Origem ECC](https://github.com/affaan-m/ECC/blob/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/skills/database-migrations/SKILL.md) |
| [`postgres-patterns`](.agents/skills/postgres-patterns/SKILL.md) | Revisar índices, RLS e transações das consultas e do executor | “Confira se dois executores podem reivindicar a mesma tentativa e se a FK aponta para a própria captura.” [Origem ECC](https://github.com/affaan-m/ECC/blob/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/skills/postgres-patterns/SKILL.md) |
| [`revisar-fastapi`](.agents/skills/revisar-fastapi/SKILL.md) | Usar o roteiro de revisão de um diff FastAPI | “Revise `backend/app/main.py` e o ciclo de vida do executor automático.” [Comando de origem no ECC](https://github.com/affaan-m/ECC/blob/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/commands/fastapi-review.md) |

As três adições são adaptações para o Urbs. As duas skills de banco usam Alembic, PostgreSQL e a suíte já disponível. O roteiro do comando `/fastapi-review` foi incorporado como `$revisar-fastapi` com as rotas, testes e permissões do Urbs. Sua execução usa o ambiente e as dependências Python do repositório.

## Planejamento e revisão

| Agente | Exemplo de pedido |
| --- | --- |
| [`explorer`](.codex/agents/explorer.toml) | “Delegue ao explorer o mapeamento do fluxo da coleta até as consultas.” |
| [`reviewer`](.codex/agents/reviewer.toml) | “Peça ao reviewer para revisar o diff em busca de regressões na coleta e nos indicadores.” |
| [`docs_researcher`](.codex/agents/docs_researcher.toml) | “Peça ao docs_researcher para confirmar a documentação e os limites do serviço de mapas.” |
| [`database-reviewer`](.codex/agents/database-reviewer.toml) | “Peça ao database-reviewer para revisar a migração 0002, o histórico e o índice da busca de trabalho.” [Origem ECC](https://github.com/affaan-m/ECC/blob/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/agents/database-reviewer.md) |

Os perfis usam modo de leitura e herdam o modelo da sessão. O perfil de banco ajuda a Pessoa B a produzir achados, com o aceite a cargo dela. As adaptações do ECC usam a [revisão 4adeee6](https://github.com/affaan-m/ECC/tree/4adeee6732a12d1540f49a4d50a38ce8c97f9a53) e a [licença MIT](.agents/skills/ECC-LICENSE.txt). A skill de avaliação da visão é específica do Urbs.

## Playwright

Use a skill `playwright` disponível no Codex quando a aplicação da Pessoa D estiver rodando. Abra o site, reproduza coleta e consulta com as contas de teste e confira o detalhe, o filtro e os indicadores. Verifique câmera e geolocalização também no celular da demonstração.
