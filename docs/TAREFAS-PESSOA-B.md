# Urbs | Pessoa B · Modelagem do banco e revisão técnica

A Pessoa A implementa o processamento da visão e a integração com a API. A Pessoa C entrega o modelo. A Pessoa D implementa o site e o dashboard. Você é responsável pela modelagem do banco e pelo aceite técnico da implementação.

## Sua tarefa

- [ ] **Entregar a modelagem.** Parta de [0001](../backend/migrations/versions/0001_capturas_resultados.py) e da proposta abaixo. Entregue um DER, um dicionário de campos, cardinalidades, chaves, restrições e índices. Para cada mudança proposta, indique a consulta ou regra que ela atende.
- [ ] **Revisar a migração e as consultas da Pessoa A.** Confira a [migração 0002](../backend/migrations/versions/0002_analise_tentativas.py) em PostgreSQL vazio e partindo da 0001 com capturas e resultados. Verifique as restrições, o preenchimento das linhas antigas, o acesso restrito no Supabase e a ordem das transações. Rode os testes de integração descritos no [README](../README.md).
- [ ] **Revisar o comportamento com falha e concorrência.** Confira que reprocessar preserva o histórico, uma execução expirada fica impedida de publicar mesmo que retorne depois e o mapa exibe um único ponto para a mesma captura. Uma captura com duas categorias soma uma vez no total e em cada categoria presente.
- [ ] **Dar o aceite da modelagem.** Registre a versão revisada e as evidências do teste. Se encontrar divergências, indique o efeito observado, o cenário para reproduzir e a alteração proposta à Pessoa A.

## Proposta inicial para seu aceite

```mermaid
erDiagram
    capturas ||--o{ analise_tentativas : possui
    capturas ||--o| resultados_atuais : possui
    analise_tentativas ||--o| resultados_atuais : produz
```

| Tabela | Campos e vínculos |
| --- | --- |
| `capturas` | `id` UUID é a PK. `coletor_id` identifica o autor. `latitude`, `longitude` e `precisao_metros` registram o ponto do aparelho. `chave_imagem` única e `tipo_imagem` identificam o objeto privado. `capturada_em`, `recebida_em` e `disponivel_em` registram os horários de captura, recebimento e confirmação. |
| `analise_tentativas` | PK `(captura_id, numero)`, com `captura_id` referenciando a captura e `numero` positivo e crescente. `estado` admite `pendente`, `em_execucao`, `falha` e `concluida`. `solicitada_em`, `iniciada_em`, `expira_em` e `finalizada_em` registram o ciclo da tentativa. `origem` distingue modelo e simulador. `versao_modelo` vem da inferência válida. `buraco` e `descarte_irregular` recebem classificações independentes quando a tentativa conclui. `codigo_falha` registra a falha técnica. |
| `resultados_atuais` | `captura_id` é PK e FK. `(captura_id, tentativa_numero)` referencia a tentativa da própria captura. `estado`, `origem`, `buraco` e `descarte_irregular` são os campos usados no detalhe, no mapa e nos indicadores. |

Ao iniciar ou agendar uma tentativa, o resultado que já estava publicado segue disponível. Ao finalizar a tentativa válida mais recente, a transação grava o histórico e substitui o resultado vigente, inclusive por falha técnica. Se o prazo expirar, o executor marca a tentativa como interrompida e cria outra com número maior. A publicação da execução expirada é rejeitada. A migração representa cada resultado legado como tentativa 1, usa a confirmação ou o recebimento como referência provisória de horário e deixa a versão desconhecida nula.

O índice parcial `ix_capturas_disponiveis` usa `(disponivel_em, id)` para a busca de trabalho. A PK composta atende ao histórico e à busca da última tentativa sem índice redundante. A PK de `resultados_atuais` atende ao detalhe e ao vínculo com o dashboard. Se o volume justificar índices adicionais de categoria ou ordenação, valide a proposta com `EXPLAIN` em dados representativos e leve em conta que os indicadores cobrem o conjunto de capturas com indícios.

**Aceite da modelagem:** Pessoa B.
