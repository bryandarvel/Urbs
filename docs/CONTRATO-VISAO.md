# Contrato de integração da visão computacional

A Pessoa A mantém o adaptador e a Pessoa C entrega o modelo. Este contrato permite a integração e o ensaio com o simulador. A Pessoa C deve confirmar a interface com o artefato real, sua versão, a cota, a licença e as condições de uso das imagens.

## Entrada

O adaptador chama a URL configurada em `VISAO_URL` com `POST multipart/form-data`. O campo `imagem` contém os bytes em JPEG, PNG ou WebP estático, até 8 MiB e 24 megapixels, conforme a coleta. O nome enviado é genérico. O adaptador envia a foto sem campos adicionais de identificação ou localização. Ao configurar `VISAO_TOKEN`, o adaptador envia `Authorization: Bearer <token>`.

Use HTTPS para um serviço remoto. A chamada completa tem prazo de 30 segundos por padrão, configurável em `VISAO_TIMEOUT_SEGUNDOS` de 1 a 60. A resposta válida é JSON de até 16 KiB, com ambas as categorias e a versão do modelo. O componente da Pessoa C pode expor o endpoint ou usar um adaptador próprio que implemente `ModeloVisao`.

## Saída e exemplos

`buraco` e `descarte_irregular` aceitam `presente`, `ausente` ou `inconclusivo`. Informe um identificador de versão com 1 a 100 caracteres em `versao_modelo`. A origem é atribuída pelo backend e aparece no histórico e na consulta como `modelo` ou `simulada`.

| Caso | Corpo HTTP 200 do modelo |
| --- | --- |
| Buraco presente | `{"buraco":"presente","descarte_irregular":"ausente","versao_modelo":"modelo-1"}` |
| Descarte presente | `{"buraco":"ausente","descarte_irregular":"presente","versao_modelo":"modelo-1"}` |
| Ambas presentes | `{"buraco":"presente","descarte_irregular":"presente","versao_modelo":"modelo-1"}` |
| Sem achados | `{"buraco":"ausente","descarte_irregular":"ausente","versao_modelo":"modelo-1"}` |
| Inconclusiva | `{"buraco":"inconclusivo","descarte_irregular":"ausente","versao_modelo":"modelo-1"}` |

Um retorno HTTP 429 ou 503 é um exemplo de falha técnica. O histórico registra `indisponivel` para resposta HTTP sem sucesso ou erro de conexão, `timeout` ao esgotar o prazo e `resposta_invalida` para um corpo fora do contrato. No detalhe da captura, essas situações têm estado `falha` e classificações nulas. Resultados inconclusivos são inferências válidas.

## Ensaios para a Pessoa D

Com `ANALISE_MODO=simulada`, escolha `ANALISE_CENARIO_SIMULADO` como `buraco`, `descarte`, `ambas`, `sem_achados`, `inconclusivo` ou `falha`. O cenário sempre devolve o mesmo resultado e a consulta identifica `origem=simulada`. Consulte o [contrato do frontend](API-PESSOA-A.md#frontend) para os formatos de detalhe, mapa e indicadores.
