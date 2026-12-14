# Urbs · Mapeamento urbano

O Urbs recebe fotos georreferenciadas e exibe indícios de buracos e descarte irregular identificados pela visão computacional. A API FastAPI fica em `backend/app/`. O frontend React fica em `web/src/`.

Consulte o [contexto](CONTEXTO.md), as [instruções para agentes](AGENTS.md) e os [roteiros de trabalho](Skills.md). O [contrato da API](docs/API-PESSOA-A.md) descreve as integrações com frontend e análise.

## Executar em PowerShell

Use Python 3.12 ou mais recente. Os comandos abaixo partem da raiz do repositório. Configure `.env` a partir do exemplo antes de migrar ou iniciar com Supabase.

```powershell
python -m venv .venv
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:criar_app --factory
```

A documentação interativa fica em `http://127.0.0.1:8000/docs`. O endpoint `/health` indica que o processo está disponível. Para testar a conexão com os serviços, execute uma captura autenticada seguida da leitura da imagem.

- Preencha `DATABASE_URL` com a conexão PostgreSQL do projeto Supabase de desenvolvimento. Use o pooler em modo sessão se a conexão direta não estiver acessível e mantenha TLS na conexão remota.
- Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`. A chave de servidor fica apenas no backend. Crie o bucket escolhido em `SUPABASE_STORAGE_BUCKET` como privado e limite-o a JPEG, PNG e WebP, até 8 MiB. Deixe a API pública do Supabase sem políticas que liberem as tabelas ou o bucket aos perfis comuns.
- Crie duas contas de teste no Supabase Auth e defina `app_metadata.urbs_perfil` com a API administrativa. Use `coletor` para uma conta e `consulta` para a outra. Chaves e senhas ficam no ambiente de desenvolvimento.
- Configure `FRONTEND_ORIGIN` com uma única origem sem barra final. Use a origem HTTPS do frontend na demo ou uma origem como `http://localhost:5173` no desenvolvimento.

## Testar sem credenciais externas

Os testes aplicam as migrações em SQLite temporário por padrão, simulam Supabase Auth e Storage no transporte HTTP e usam imagens sintéticas geradas em memória. Para verificar também o dialeto e os bloqueios usados no deploy, defina `URBS_TEST_POSTGRES_URL` para um PostgreSQL descartável com permissão de criar esquemas. Cada teste de API cria seu próprio esquema temporário e o remove no fim.

O Alembic com `--sql` gera o SQL sem abrir conexão. Use `DATABASE_URL=postgresql+psycopg://` no terminal dedicado à geração para selecionar o dialeto PostgreSQL.

```powershell
.\.venv\Scripts\python.exe -m pytest -q --cov=backend
$env:DATABASE_URL = 'postgresql+psycopg://'
.\.venv\Scripts\python.exe -m alembic upgrade head --sql
Remove-Item Env:DATABASE_URL
.\.venv\Scripts\ruff.exe check backend tests
.\.venv\Scripts\pyright.exe --pythonpath .\.venv\Scripts\python.exe backend
```

## Demonstrar a análise automática

1. Para reproduzir o fluxo da API sem Supabase ou modelo externo, rode o teste abaixo. Ele envia um JPEG sintético via HTTP de teste, aguarda uma falha simulada, agenda nova tentativa e confere o detalhe, o mapa e os indicadores.

   ```powershell
   .\.venv\Scripts\python.exe -m pytest -q tests/integration/test_api.py -k executor_automatico
   ```

2. Com um Supabase de desenvolvimento, aplique as migrações e inicie a API com `ANALISE_MODO=simulada` e `ANALISE_CENARIO_SIMULADO=ambas` no ambiente. Envie a foto com a conta coletora pelo site ou pelo [exemplo de chamada da API](docs/API-PESSOA-A.md#enviar-e-consultar-uma-captura). Anote o ID devolvido.
3. Com a conta de consulta, confira as duas categorias presentes e a origem simulada no detalhe. O mapa deve ter um ponto para esse ID e os indicadores devem somar uma captura ao total e uma por categoria.
4. Para ensaiar o reprocessamento, altere o cenário para `descarte`, reinicie a API e agende o mesmo ID no terminal do operador. O ponto mantém o ID e a categoria de buracos sai da contagem dessa captura após a nova análise.

   ```powershell
   $capturaId = 'd0ff60e6-b248-43d5-a6af-0717471c0563' # Substitua pelo ID devolvido.
   .\.venv\Scripts\python.exe -m backend.app.analise reprocessar $capturaId
   ```

`ANALISE_MODO=modelo` ativa a inferência real via `VISAO_URL` e `VISAO_TOKEN` quando necessário. O [contrato da visão](docs/CONTRATO-VISAO.md) descreve a entrada e a saída esperadas. O aceite via navegador depende do frontend da Pessoa D, do ambiente Supabase e do endpoint ou adaptador da Pessoa C. Nesse ensaio, repita a coleta e confirme no dashboard o retorno identificado como `origem=modelo`.

Para usar o Orbis no mesmo processo da API, configure `ANALISE_MODO=onnx`. O arquivo `backend/modelos/orbis.onnx` é uma exportação CPU do checkpoint `orbis.pt` com entrada RGB com lado maior de 640 px e preenchimento até múltiplos de 32 e opset 17. O build padrão instala o ONNX Runtime para CPU. Confira `origem=modelo` nos pontos do mapa. A versão `orbis-yolo-v1-onnx-retangular` fica registrada no histórico de análise.

## Preparar a API no Render

Crie um Web Service Python com a raiz do repositório e use `pip install -r requirements.txt` como Build Command. Use `uvicorn backend.app.main:criar_app --factory --host 0.0.0.0 --port $PORT` como Start Command e `/health` como Health Check Path. Defina as variáveis no painel do serviço e aplique `alembic upgrade head` ao banco de desenvolvimento antes de iniciar a API. Configure a origem HTTPS entregue pelo frontend e faça o ensaio com as duas contas e uma foto de teste. [Guia oficial de deploy FastAPI no Render](https://render.com/docs/deploy-fastapi)
