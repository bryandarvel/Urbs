---
name: revisar-fastapi
description: Revisa um diff ou diretório da API FastAPI do Urbs com foco no contrato HTTP, permissões e trabalho em segundo plano.
metadata:
  origin: ECC
---

# Revisão FastAPI do Urbs

1. Leia as rotas alteradas, a montagem em `backend/app/main.py` e o contrato afetado em `docs/API-PESSOA-A.md`. Confirme os status, campos, erros e os perfis de acesso.
2. Em alterações da análise, siga o fluxo desde a confirmação do upload até detalhe, mapa e indicadores. Confira início e encerramento do executor, isolamento das chamadas bloqueantes, falha do serviço e publicação após nova tentativa.
3. Execute os testes relevantes de `tests/integration/test_api.py` e `tests/integration/test_visao_http.py` quando estiver validando o comportamento local. Indique quais integrações foram simuladas.
4. Entregue achados com gravidade, arquivo, linha, cenário e efeito para a equipe. Registre lacunas do aceite que dependem de serviços reais.

Adaptação do comando fastapi-review do ECC sob licença MIT. O roteiro é invocado como skill no Codex.
