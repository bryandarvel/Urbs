# Urbs | Pessoa B · Modelagem do banco e revisão técnica

A Pessoa A prepara o ambiente de desenvolvimento e mantém a API. Você, Pessoa B, finaliza a revisão de banco, confere o isolamento dos dados no Supabase e registra o aceite técnico da modelagem. O ensaio de banco e API pode usar a análise simulada.

## Tarefas

- [x] **Atualizar a modelagem já entregue.** O relatório preserva o DER, o dicionário, as chaves e os índices e registra o comportamento de uma execução expirada. [Migração 0002](../backend/migrations/versions/0002_analise_tentativas.py)
- [x] **Consolidar a evidência local.** A Pessoa A verificou o upgrade de banco vazio e de `0001` com dados, a FK composta, a concorrência e a recuperação após expiração. O ensaio complementar também confirmou a preservação do histórico e a contagem por captura após reprocessar uma falha. [Ensaio local complementar](MODELAGEM-BANCO-PESSOA-B.md#ensaio-local-complementar--falha-e-reprocessamento)
- [x] **Validar o Supabase de desenvolvimento com a Pessoa A.** O aceite anterior registra a API publicada, o banco migrado, o bucket privado e os cenários com dois coletores e uma conta `consulta`. [Resultados do ensaio hospedado](MODELAGEM-BANCO-PESSOA-B.md#resultados-do-ensaio-hospedado)
- [x] **Registrar a decisão de aceite.** O relatório reúne o aceite hospedado e o parecer do ensaio local executado pela Pessoa A em cobertura à Pessoa B. [Relatório da modelagem](MODELAGEM-BANCO-PESSOA-B.md)

As tarefas técnicas desta revisão foram concluídas. A Pessoa A deve repetir os cenários afetados quando houver mudanças nas migrações, no executor ou nas consultas. A Pessoa B pode retomar a revisão das próximas alterações com o relatório como referência. [README](../README.md)

## Verificação no ambiente hospedado

| Cenário | Resultado esperado |
| --- | --- |
| Acesso direto às tabelas com cliente anônimo ou autenticado comum, se a API de dados estiver exposta | Nenhuma linha privada de `capturas`, `analise_tentativas` ou `resultados_atuais` é retornada. A operação pode ser negada ou retornar vazio conforme as permissões do ambiente. |
| Acesso direto ao objeto com chave de uma foto de teste, sem credencial de servidor | O endereço público e o acesso direto com token comum não devolvem a foto. |
| Coletor A envia e consulta a própria captura pela API | `POST /capturas` retorna 201 com o ID. Detalhe e imagem retornam 200 para o coletor A. |
| Coletor B tenta acessar o detalhe e a imagem da captura do coletor A | Ambas as chamadas retornam 404. |
| Perfil `consulta` usa a API | Detalhe, imagem, mapa e indicadores retornam 200. O perfil recebe 403 ao tentar enviar foto. Um coletor recebe 403 ao chamar o dashboard. |
| Resultado simulado com as duas categorias presentes | O mapa contém um ponto para o ID enviado. Em relação aos totais anteriores, essa captura soma um ao total geral e um em cada categoria. A origem `simulada` aparece no detalhe e no ponto. |

Registre os códigos HTTP, as contagens ou as mensagens de erro com dados de teste. Mantenha tokens, chaves, senhas e fotos reais fora do relatório. Se a API de dados estiver desativada, registre essa configuração como evidência. Consulte o [contrato da API](API-PESSOA-A.md) para as rotas e o exemplo de envio.

## Evidência local disponível

A Pessoa A executou a suíte que sustenta o aceite hospedado e obteve **24 testes aprovados no PostgreSQL 18.6**. Em um ensaio local separado, uma role sem `BYPASSRLS` e com permissão de `SELECT` recebeu zero linhas em cada uma das três tabelas, mesmo com dados de teste presentes. O commit publicado e os resultados do Supabase constam do relatório. [Aceite técnico da Pessoa B](MODELAGEM-BANCO-PESSOA-B.md#aceite-técnico-da-pessoa-b)

No ensaio local complementar de 2026-12-04, a suíte voltou a passar com 24 testes. A Pessoa A confirmou pelo CLI oficial que a captura que falhou manteve o ID e o histórico após reprocessar. O detalhe passou a mostrar o resultado simulado da tentativa 2, com um ponto por filtro do mapa e acréscimo de um em cada categoria. [Ensaio local complementar](MODELAGEM-BANCO-PESSOA-B.md#ensaio-local-complementar--falha-e-reprocessamento)

## Retorno esperado

Entregue o arquivo `MODELAGEM-BANCO-PESSOA-B.md` atualizado, com a modelagem existente e o seguinte registro ao final. Preencha os resultados observados. Use `Pendente` quando faltar acesso ou evidência para concluir um cenário.

```markdown
## Aceite técnico da Pessoa B

- Decisão — Aprovado / Ajustes necessários / Pendente
- Commit revisado —
- Revisão Alembic aplicada —
- Data e ambiente do ensaio —
- Evidência local aproveitada —

| Cenário | Resultado observado | Situação | Evidência |
| --- | --- | --- | --- |
| Migração, histórico e concorrência | | | |
| Acesso direto às tabelas | | | |
| Acesso direto à foto privada | | | |
| Envio e leitura da própria captura | | | |
| Bloqueio entre coletores | | | |
| Permissões do perfil de consulta | | | |
| Mapa e indicadores com duas categorias | | | |

### Achados e pendências

- Cenário e reprodução —
- Efeito observado e impacto —
- Ajuste proposto ou dependência —
- Pessoa responsável —
```

Use **Aprovado** quando a modelagem estiver atualizada e os cenários aplicáveis tiverem evidências e resultados esperados. Use **Ajustes necessários** quando houver divergência técnica a corrigir e **Pendente** quando faltar ambiente, acesso ou evidência.

## Referência da modelagem

```mermaid
erDiagram
    capturas ||--o{ analise_tentativas : possui
    capturas ||--o| resultados_atuais : possui
    analise_tentativas ||--o| resultados_atuais : produz
```

| Tabela | Campos e vínculos |
| --- | --- |
| `capturas` | `id` UUID é a PK. `coletor_id` identifica o autor. `latitude`, `longitude` e `precisao_metros` registram o ponto do aparelho. `chave_imagem` única e `tipo_imagem` identificam o objeto privado. `capturada_em`, `recebida_em` e `disponivel_em` registram os horários de captura, recebimento e confirmação. |
| `analise_tentativas` | PK `(captura_id, numero)`, com `captura_id` referenciando a captura. O banco exige um número positivo e o executor atribui a sequência crescente. `estado` admite `pendente`, `em_execucao`, `falha` e `concluida`. `solicitada_em`, `iniciada_em`, `expira_em` e `finalizada_em` registram o ciclo da tentativa. `origem` distingue modelo e simulador. `versao_modelo` vem da inferência válida. `buraco` e `descarte_irregular` recebem classificações independentes quando a tentativa conclui. `codigo_falha` registra a falha técnica. |
| `resultados_atuais` | `captura_id` é PK e FK. `(captura_id, tentativa_numero)` referencia a tentativa da própria captura. `estado`, `origem`, `buraco` e `descarte_irregular` são os campos usados no detalhe, no mapa e nos indicadores. |

Ao iniciar ou agendar uma tentativa, o resultado que já estava publicado segue disponível. Ao finalizar a tentativa válida mais recente, a transação grava o histórico e substitui o resultado vigente, inclusive por falha técnica. Se o prazo expirar, o executor registra `falha` com o código `execucao_interrompida` e cria outra tentativa com número maior. A publicação da execução expirada é rejeitada. A migração representa cada resultado legado como tentativa 1, usa a confirmação ou o recebimento como referência provisória de horário e deixa a versão desconhecida nula.

O índice parcial `ix_capturas_disponiveis` usa `(disponivel_em, id)` para a busca de trabalho. A PK composta atende ao histórico e à busca da última tentativa sem índice redundante. A PK de `resultados_atuais` atende ao detalhe e ao vínculo com o dashboard. Se o volume justificar índices adicionais de categoria ou ordenação, valide a proposta com `EXPLAIN` em dados representativos e leve em conta que os indicadores cobrem o conjunto de capturas com indícios.

**Aceite da modelagem:** Pessoa B.
