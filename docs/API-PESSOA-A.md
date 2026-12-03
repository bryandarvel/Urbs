# Urbs · Contratos da API da Pessoa A

## Frontend

O frontend autentica com Supabase Auth usando a chave publicável. Em cada chamada à FastAPI, envie `Authorization: Bearer <access_token>` com o token da sessão do usuário. `GET /sessao` devolve `id` e `perfil`. O coletor pode enviar fotos e ler as próprias capturas. O perfil `consulta` tem acesso de leitura ao dashboard e às capturas.

### Enviar e consultar uma captura

Envie `multipart/form-data` com `imagem`, `latitude`, `longitude`, `precisao_metros` e `capturada_em`. A latitude vai de −90 a 90, a longitude de −180 a 180 e a precisão deve ser finita e não negativa. Envie data e hora ISO 8601 com fuso. A API valida arquivos estáticos JPEG, PNG e WebP com até 8 MiB e 24 megapixels. Converta HEIC no cliente ou selecione um formato suportado.

Exemplo em PowerShell com um token e uma imagem sintética de teste:

```powershell
$api = 'http://127.0.0.1:8000'
curl.exe -sS -X POST "$api/capturas" `
  -H "Authorization: Bearer $env:URBS_TOKEN_COLETOR" `
  -F "imagem=@foto-teste.jpg" `
  -F "latitude=-23.55" -F "longitude=-46.63" -F "precisao_metros=7.5" `
  -F "capturada_em=2026-12-03T10:00:00-03:00"
```

HTTP 201 devolve `{"captura_id":"<uuid>","estado_captura":"salva"}`. O ID identifica a foto armazenada. Use `GET /capturas/{captura_id}` para obter a localização, os horários em UTC e a classificação vigente. O exemplo abaixo mostra a captura antes do retorno da IA.

```json
{
  "captura_id": "d0ff60e6-b248-43d5-a6af-0717471c0563",
  "latitude": -23.55,
  "longitude": -46.63,
  "precisao_metros": 7.5,
  "capturada_em": "2026-12-03T13:00:00Z",
  "recebida_em": "2026-12-03T13:00:10Z",
  "estado_analise": "pendente",
  "situacao_analise": "pendente",
  "buraco": null,
  "descarte_irregular": null,
  "origem": null
}
```

`GET /capturas/{id}/imagem` devolve os bytes com o tipo de imagem. Em um navegador, use uma requisição autenticada e mostre o `Blob` recebido. A URL do Storage continua privada.

| HTTP | O que o frontend deve mostrar |
| --- | --- |
| 401 | Entre novamente com a conta da demonstração. |
| 403 | A conta não tem permissão para esta operação. |
| 404 | A captura não está disponível para este usuário. |
| 413 | Reduza a imagem para até 8 MiB. |
| 422 | Confira os dados da captura ou use uma imagem de formato aceito. |
| 503 | O serviço está indisponível ou a gravação não pôde ser confirmada. |

Por exemplo, coordenadas fora do limite retornam `{"detail":"Latitude ou longitude fora do intervalo."}`. Campos ausentes recebem a lista de erros `detail` da FastAPI.

### Mapa e indicadores

- `GET /dashboard/mapa` devolve uma lista com `captura_id`, `latitude`, `longitude`, `capturada_em`, `categorias` e `origem`. Os filtros são `?categoria=buraco` e `?categoria=descarte_irregular`. Um ponto filtrado mantém todas as categorias presentes naquela foto.
- `GET /dashboard/indicadores` devolve os totais gerais. Uma foto com as duas categorias conta uma vez no total e uma vez em cada categoria. Exemplo simulado: `{"total_capturas_com_indicios":1,"por_categoria":{"buraco":1,"descarte_irregular":1},"capturas_simuladas":1}`.
- Rotule o dashboard como **Capturas com indícios detectados pela IA**. Identifique registros com `origem=simulada`. O detalhe usa um de cinco valores em `situacao_analise`: `pendente`, `falha`, `sem_achados`, `inconclusivo` ou `com_indicios`. Em uma análise mista, mostre também a classificação de cada categoria. Uma falha ou uma pendência pede atenção diferente de “sem achados”.

## Integração entre coleta e análise

A coleta confirma `capturas.disponivel_em` depois que o Storage grava a foto. Com a análise habilitada, o executor localiza capturas disponíveis, reivindica uma tentativa e recupera a foto privada com `ServicoCapturas.ler_imagem(captura_id)`. O contrato do provedor está em [Integração da visão computacional](CONTRATO-VISAO.md).

O módulo `analise` publica em `resultados_atuais` uma linha por `captura_id`. Sem linha, o detalhe responde como pendente. Se já houver resultado, ele segue vigente durante o reprocessamento. O executor grava a tentativa válida mais recente e publica seu desfecho na mesma transação.

| Campo | Valores |
| --- | --- |
| `captura_id` | UUID de uma captura disponível. |
| `estado` | `pendente`, `falha` ou `concluida`. |
| `buraco` e `descarte_irregular` | Em `concluida`, cada categoria usa `presente`, `ausente` ou `inconclusivo`. Nos demais estados, ambas ficam nulas. |
| `origem` | `modelo` para inferência real ou `simulada` para testes. |
| `tentativa_numero` | Referência da projeção à tentativa da mesma captura. Campo interno. |

Para reprocessar, o operador usa o comando descrito no [roteiro da demo](../README.md#demonstrar-a-análise-automática). Quando uma nova execução conclui ou falha, as consultas passam a refletir esse desfecho no mesmo ID.

### Falha parcial no envio

A API reserva a chave da imagem no banco, grava o objeto e só depois confirma a disponibilidade. Se a reserva falhar, o upload ao Storage ainda não ocorreu. Se o Storage ou a confirmação falhar, o log da API identifica o ID e a reserva permite ao operador conferir o estado no banco e no bucket. Uma reserva sem `disponivel_em` fica fora da leitura, do processamento e do dashboard. Se a confirmação no PostgreSQL tiver sido efetivada apesar do erro recebido pelo cliente, a captura segue disponível para o executor. Antes de repetir um envio com confirmação ambígua, o operador deve conferir esse ID para evitar uma segunda captura. A reconciliação dessas reservas é uma operação manual nesta etapa.
