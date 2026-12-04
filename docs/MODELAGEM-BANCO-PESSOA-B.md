# Modelagem e revisão técnica — Pessoa B

Status atual — aceite técnico aprovado no ambiente de desenvolvimento. Ensaio local complementar de falha e reprocessamento aprovado pela Pessoa A, em cobertura à Pessoa B.

## DER

~~~mermaid
erDiagram
    capturas ||--o{ analise_tentativas : possui
    capturas ||--o| resultados_atuais : projeta
    analise_tentativas ||--o| resultados_atuais : referencia

    capturas {
        uuid id PK
        uuid coletor_id
        float latitude
        float longitude
        float precisao_metros
        string chave_imagem UK
        string tipo_imagem
        timestamptz capturada_em
        timestamptz recebida_em
        timestamptz disponivel_em
    }

    analise_tentativas {
        uuid captura_id PK,FK
        int numero PK
        string estado
        timestamptz solicitada_em
        timestamptz iniciada_em
        timestamptz expira_em
        timestamptz finalizada_em
        string origem
        string versao_modelo
        string buraco
        string descarte_irregular
        string codigo_falha
    }

    resultados_atuais {
        uuid captura_id PK,FK
        int tentativa_numero FK
        string estado
        string origem
        string buraco
        string descarte_irregular
    }
~~~

Uma captura pode ter zero ou muitas tentativas. Cada captura tem zero ou uma linha de resultado vigente. A chave estrangeira composta de resultados_atuais para analise_tentativas garante que a tentativa publicada pertença à mesma captura. Como captura_id também é a PK de resultados_atuais, uma tentativa pode ser a vigente para no máximo uma captura.

## Dicionário de dados

| Tabela | Campo | Tipo / nulabilidade | Regra e uso |
|---|---|---|---|
| capturas | id | UUID, PK | Identifica a foto e ancora as relações. |
| capturas | coletor_id | UUID, obrigatório | Identifica quem coletou. |
| capturas | latitude, longitude | float, obrigatórios | Coordenada do aparelho; validações de faixa protegem o ponto do mapa. |
| capturas | precisao_metros | float, obrigatório | Precisão estimada; não pode ser negativa. |
| capturas | capturada_em, recebida_em | timestamp com fuso, obrigatórios | Momento da foto e chegada à API. |
| capturas | chave_imagem | varchar(80), obrigatório, único | Referência ao objeto privado; unicidade impede reutilizar a mesma chave. |
| capturas | tipo_imagem | varchar(24), obrigatório | Tipo do arquivo privado. |
| capturas | disponivel_em | timestamp com fuso, anulável | NULL mantém a captura fora do executor, detalhe e mapa até o arquivo estar confirmado. |
| analise_tentativas | captura_id, numero | UUID + integer, PK composta | Identidade da tentativa e FK para capturas. |
| analise_tentativas | estado | varchar(16), obrigatório | pendente, em_execucao, concluida ou falha, conforme checks de ciclo. |
| analise_tentativas | solicitada_em | timestamp com fuso, obrigatório | Criação/agendamento da tentativa; também é a referência histórica provisória do legado. |
| analise_tentativas | iniciada_em, expira_em, finalizada_em | timestamp com fuso, anuláveis | Permitem reivindicação, lease e encerramento; checks vinculam cada combinação ao estado. |
| analise_tentativas | origem | varchar(12), anulável enquanto pendente | modelo ou simulada; exigida ao executar ou encerrar. |
| analise_tentativas | versao_modelo | varchar(100), anulável | Versão declarada por uma inferência válida; NULL quando desconhecida ou sem resposta válida. |
| analise_tentativas | buraco, descarte_irregular | varchar(12), anuláveis | presente, ausente ou inconclusivo quando concluída; ambos NULL nos outros estados. |
| analise_tentativas | codigo_falha | varchar(24), anulável | Obrigatório no estado falha. Para lease expirado, o executor registra execucao_interrompida. |
| resultados_atuais | captura_id | UUID, PK e FK | Mantém no máximo uma projeção de dashboard por captura. |
| resultados_atuais | tentativa_numero | integer, obrigatório desde 0002 | FK composta com captura_id para a tentativa publicada. |
| resultados_atuais | estado, origem, buraco, descarte_irregular | varchar, campos da 0001 | Projeção atual consumida pelo detalhe, mapa e indicadores; categorias são NULL em falha/pendente. |

## Chaves, restrições e índices

| Regra / estrutura | Mudança ou objeto | Consulta ou comportamento atendido |
|---|---|---|
| PK de capturas | id UUID | Detalhe de uma captura e junção com mapa. |
| UK de capturas | chave_imagem | Evita duplicar a referência ao objeto privado. |
| Checks de capturas | faixas de latitude/longitude e precisão não negativa | Evita coordenadas e precisão inválidas antes de expor pontos no mapa. |
| PK de analise_tentativas | (captura_id, numero) | Histórico por foto e busca da tentativa mais recente com ORDER BY numero DESC LIMIT 1; o índice da PK já atende essa busca, então não duplicar índice. |
| FK de analise_tentativas | captura_id → capturas.id | Impede histórico órfão. |
| Check de tentativa | numero > 0 | O banco exige número positivo. O executor atribui a sequência crescente. |
| Checks de estado e categorias | presença ou ausência dos horários conforme o estado, origem, código de falha e valores de cada classificação | Bloqueia combinações inválidas e diferencia ausência de achados de resposta inconclusiva/falha. |
| PK de resultados_atuais | captura_id | Responde ao detalhe e limita a uma linha vigente por captura. |
| FK composta de resultados_atuais | (captura_id, tentativa_numero) → analise_tentativas(captura_id, numero) | Garante que a projeção publicada pertence à foto correspondente. |
| Índice parcial ix_capturas_disponiveis | (disponivel_em, id) WHERE disponivel_em IS NOT NULL | Ordena a fila elegível e ajuda o executor a reivindicar a próxima captura. |
| RLS | habilitada para capturas e resultados_atuais em 0001 e analise_tentativas em 0002 | Mantém tabelas fora do acesso público sem política explícita; verificar as roles reais no Supabase. |

Não proponho índice de categoria ou estado adicional sem plano de execução e volume representativo. O dashboard lê somente resultados_atuais, exige captura disponível, estado concluída e pelo menos uma categoria presente. Por causa da PK de resultados_atuais, cada captura entra uma vez no total; os dois COUNT condicionais contam uma vez em cada categoria presente.

## Revisão estática de 0002 e do fluxo

- 0002 adiciona analise_tentativas, o índice parcial, tentativa_numero e a FK composta; migra cada linha preexistente de resultados_atuais para tentativa 1.
- Para legado, solicitada_em e finalizada_em usam COALESCE(c.disponivel_em, c.recebida_em); versão do modelo fica NULL. Resultado pendente não ganha finalizada_em. Falha legada recebe codigo_falha='legado'.
- A FK composta e a relação não anulável para resultados existentes estão alinhadas: o preenchimento acontece antes de exigir tentativa_numero e criar a FK.
- reivindicar bloqueia a captura com FOR UPDATE e SKIP LOCKED; lease expirado é marcado como falha/execucao_interrompida, e uma nova tentativa usa número maior.
- finalizar bloqueia a captura e exige que a tentativa ainda seja a última, esteja em_execucao e não tenha expirado. Atualização do histórico e publicação em resultados_atuais ocorrem na mesma transação. Resposta atrasada de tentativa velha não publica.
- Consultas de mapa e indicadores fazem join de capturas com resultados_atuais, sem agregar analise_tentativas; por isso tentativas históricas não duplicam ponto ou contagem.
- A expiração encerra a tentativa com `estado='falha'` e `codigo_falha='execucao_interrompida'`. O executor cria uma tentativa com número maior e rejeita publicação tardia. O executor controla a ordem cronológica. Os checks de datas exigem a presença ou ausência de campos conforme o estado.
- Downgrade remove analise_tentativas e tentativa_numero, portanto descarta o histórico e vínculo introduzidos em 0002. Fazer rollback somente se essa perda for aceitável no banco descartável.

## Validação e evidências

A inspeção documental confirmou que o repositório contém testes para:
- migração a partir de 0001 com capturas, resultado concluído, pendente e captura sem resultado;
- FK rejeitando resultado que aponta para tentativa/captura inexistente;
- tentativa concorrente única, recuperação do lease e rejeição da publicação tardia;
- reprocessamento sem duplicar o ponto, com duas categorias contadas uma vez cada;
- falha posterior substituindo o resultado vigente sem apagar o histórico.

## Evidência local fornecida pela Pessoa A

- **Suite local** — 24 testes aprovados em PostgreSQL 18.6. A Pessoa A executou a suíte sobre arquivos idênticos aos do commit [430ce3d](https://github.com/bryandarvel/Urbs/commit/430ce3df7f8d4704c1dab101ad651063261c8c32). A suíte cobre esquema vazio, migração de legado, FK composta, reivindicação concorrente, recuperação de execução expirada, reprocessamento e contagem por captura.
- **Isolamento local** — em ensaio separado da Pessoa A, uma role sem `BYPASSRLS`, com permissão de `SELECT`, recebeu zero linhas em `capturas`, `analise_tentativas` e `resultados_atuais` mesmo com dados de teste presentes.

Compare o commit implantado com a versão que sustenta essa evidência. Se a migração, o executor ou as consultas mudarem, repita os testes afetados e registre a versão e o resultado no relatório.

## Aceite técnico da Pessoa B

- **Decisão** — Aprovado
- **Data da revisão documental** — 2026-12-03
- **Referência da revisão** — `430ce3df7f8d4704c1dab101ad651063261c8c32`
- **Data e ambiente do ensaio** — 2026-12-04, desenvolvimento no Render e Supabase
- **URL da API** — [Urbs de desenvolvimento](https://urbs-9ktb.onrender.com)
- **Commit implantado** — `430ce3d`, informado pela Pessoa A a partir de *Events* no Render. Corresponde à referência da evidência local.
- **Revisão Alembic aplicada** — `0002_analise_tentativas`. A captura enviada à API hospedada foi encontrada nesse banco, o que confirma a associação com o serviço testado.
- **ID da captura sintética** — `2d777b63-2eba-4053-8efc-f514debe4fb3`

Em 2026-12-04, `GET /health` retornou HTTP 200 com `status=ok`. A consulta administrativa do bucket `capturas` retornou HTTP 200 com `public=false`. A Pessoa A confirmou que **Enable Data API** está desativada no painel do projeto. A raiz REST retornou HTTP 401 na verificação inicial. No ensaio, os pedidos diretos à tabela `capturas` retornaram HTTP 503 para ambos os perfis, sem linhas. A evidência de isolamento inclui também a consulta SQL com as roles do Supabase registrada abaixo.

### Preparação com a Pessoa A

A Pessoa A prepara a API conectada ao Supabase de desenvolvimento, confirma o commit implantado e a saída de `alembic current` nesse banco, e confirma o bucket privado. O ensaio usa `ANALISE_MODO=simulada`, `ANALISE_CENARIO_SIMULADO=ambas`, duas contas distintas com perfil `coletor`, uma conta `consulta` e uma foto sintética. Confirme as sessões via `GET /sessao` e verifique que os IDs dos coletores são distintos. Confirme o acesso em sessão acompanhada ou por canal seguro. Registre status HTTP, contagens e identificadores de teste. Mantenha senhas, chaves, tokens, URLs assinadas e imagens fora do relatório.

### Resultados do ensaio hospedado

| Cenário | Como verificar e resultado esperado | Resultado observado | Situação e evidência |
|---|---|---|---|
| Própria captura | O coletor 1 envia uma foto e obtém o detalhe e a imagem. | Envio 201. Detalhe e imagem 200. Os bytes da imagem recebida pela API coincidiram com os do PNG enviado. | Aprovado |
| Tabelas privadas | Acesso direto sem leitura de registros privados. | Data API desativada no painel, conforme confirmado pela Pessoa A. No PostgreSQL, as três tabelas tinham RLS ativo e uma linha da captura. Com `SET LOCAL ROLE`, `anon` e `authenticated` viram zero linhas nas três consultas filtradas pelo ID do ensaio. | Aprovado |
| Foto privada | O endereço público e o endpoint autenticado com token comum não entregam a foto. | Os dois pedidos retornaram HTTP 400 sem imagem para a chave do objeto existente. A leitura do mesmo objeto pela API do Urbs retornou 200 e confirmou os bytes. | Aprovado |
| Separação entre coletores | O coletor 2 tenta ler a captura do coletor 1. | Detalhe e imagem retornaram 404. `GET /sessao` confirmou dois coletores distintos. | Aprovado |
| Permissões de consulta | A conta `consulta` tem acesso de leitura. O dashboard é restrito a esse perfil. | A conta de consulta recebeu 200 no detalhe, imagem, mapa e indicadores e 403 no envio. O coletor recebeu 403 nas duas rotas do dashboard. | Aprovado |
| Mapa e indicadores | As duas categorias presentes geram um ponto e acrescentam um ao total e a cada categoria. | Detalhe concluído com as duas categorias presentes e origem `simulada`. O mapa retornou um ponto para o ID, também com as duas categorias e origem `simulada`. A variação foi de +1 no total, +1 em buraco e +1 em descarte irregular. | Aprovado |

### Ocorrência durante a preparação

Na primeira verificação de `GET /sessao`, os rótulos de coletor 1 e consulta estavam invertidos no arquivo local. A conferência dos perfis retornados pela API identificou três contas distintas com a distribuição esperada. A Pessoa B mapeou as contas pelos perfis observados e executou o ensaio. Os seis cenários passaram.

## Ensaio local complementar — Falha e reprocessamento

A Pessoa A executou o ensaio em 2026-12-04, em Windows com Python 3.14.7 e PostgreSQL 18.6 local descartável. O código testado foi o de `0906a252e10c9cac244b1909dffd8549923e1ee4`. O Alembic aplicou `0001_capturas_resultados` e `0002_analise_tentativas` sobre um banco vazio. A consulta a `alembic_version` retornou `0002_analise_tentativas`.

O cliente de testes chamou a API FastAPI e o executor automático do Urbs. O PostgreSQL era real. Auth e Storage usaram o transporte simulado da suíte, com contas fictícias e um JPEG sintético. O ensaio foi inteiramente local. Os resultados de permissões e armazenamento no Render e no Supabase constam do aceite hospedado acima.

`POST /capturas` devolveu HTTP 201 e o ID `4296f194-f13d-49d3-b4db-a0fa00ead763`. As consultas ao detalhe, ao mapa e aos indicadores devolveram HTTP 200 nas etapas verificadas.

| Etapa | Histórico esperado | Histórico observado no PostgreSQL | Resultado vigente observado |
| --- | --- | --- | --- |
| Executor em `simulada`, cenário `falha` | Tentativa 1 registra falha técnica. | Tentativa 1 em `falha`, com `codigo_falha=indisponivel`, `origem=simulada`, versão nula e sem classificação por categoria. | Aponta para a tentativa 1. Detalhe com estado `falha`, origem `simulada` e ambas as categorias nulas. |
| CLI `reprocessar` com o mesmo ID | Tentativa 2 fica pendente e a tentativa 1 segue como vigente até a publicação. | O comando terminou com sucesso, informou o mesmo ID e agendou a tentativa 2. A tentativa 1 continuou em `falha` e a 2 entrou em `pendente`. | Seguiu apontando para a tentativa 1, com os mesmos campos. |
| Executor em `simulada`, cenário `ambas` | Tentativa 2 concluída substitui o resultado vigente da mesma captura e preserva a tentativa 1. | A linha da captura e a linha da tentativa 1 foram comparadas integralmente antes e depois. A tentativa 2 ficou `concluida`, com `versao_modelo=simulador-1`, `origem=simulada`, as duas categorias `presente` e código de falha nulo. | Uma linha para o mesmo ID, apontando para a tentativa 2. O detalhe devolveu `concluida`, `simulada`, `buraco=presente` e `descarte_irregular=presente`, iguais aos campos gravados. |

| Consulta | Antes do envio | Após a falha | Após reprocessar — esperado | Após reprocessar — observado |
| --- | ---: | ---: | ---: | ---: |
| Pontos em `/dashboard/mapa` | 0 | 0 | 1 | 1 |
| Pontos com `?categoria=buraco` | 0 | 0 | 1 | 1 |
| Pontos com `?categoria=descarte_irregular` | 0 | 0 | 1 | 1 |
| `total_capturas_com_indicios` | 0 | 0 | 1 | 1 |
| `por_categoria.buraco` | 0 | 0 | 1 | 1 |
| `por_categoria.descarte_irregular` | 0 | 0 | 1 | 1 |
| `capturas_simuladas` | 0 | 0 | 1 | 1 |

Os três pedidos ao mapa após a publicação devolveram o mesmo ID, com origem `simulada` e as duas categorias. A diferença em relação ao estado inicial foi de um ponto no mapa e uma unidade em cada indicador.

O roteiro extraído deste relatório foi executado novamente em outro banco vazio. A captura `87582c14-4148-4486-931e-a5bdd22c518c` reproduziu os estados, os vínculos e as contagens acima. `alembic current` retornou `0002_analise_tentativas (head)`.

### Parecer sobre a modelagem

- O catálogo PostgreSQL confirmou a PK `(captura_id, numero)` em `analise_tentativas`, as referências a `capturas`, a PK de `resultados_atuais` em `captura_id` e a FK composta validada `(captura_id, tentativa_numero)` para a tentativa da mesma captura. Os checks de número, estado, origem e categorias estavam validados, e as três tabelas tinham RLS ativo.
- O detalhe e o dashboard leem a projeção de uma linha por captura. A publicação atualiza tentativa e projeção na mesma transação. A FK protege o vínculo e o executor sincroniza estado, origem e categorias com a tentativa publicada.
- O `EXPLAIN` da busca isolada da última tentativa usou `Index Scan Backward` na PK de `analise_tentativas`. O recorte da fila que filtra `disponivel_em IS NOT NULL` e ordena por `(disponivel_em, id)` usou `Index Only Scan` em `ix_capturas_disponiveis`. São planos de consultas isoladas em uma base pequena. O ensaio verificou cardinalidade e consistência, sem medir desempenho em volume.
- A suíte em PostgreSQL teve **24 testes aprovados e 94% de cobertura**. Inclui migração de legado, rejeição da FK inválida, downgrade de teste, reivindicação concorrente, recuperação após expiração e bloqueio de publicação tardia. Ruff e Pyright passaram. O SQL offline do Alembic foi gerado. A suíte emitiu um aviso de depreciação do uso de `httpx` pelo `TestClient` do Starlette.

**Decisão do ensaio complementar — Aprovado.** Os resultados esperados coincidiram com a API e o banco. A Pessoa B pode retomar a revisão com este registro. A Pessoa A deve repetir os cenários afetados se uma mudança posterior alterar as migrações, o executor ou as consultas. Este ensaio não indicou ajustes na modelagem.

### Como reproduzir

Na raiz do Urbs, use um PostgreSQL de teste vazio em `127.0.0.1` ou `localhost`, com as dependências de desenvolvimento instaladas. Ajuste a conexão abaixo para esse banco. O roteiro aplica as migrações, usa o `TestClient` com o mesmo transporte simulado nos dois cenários e chama o CLI oficial em um processo separado. Use um banco vazio a cada execução do roteiro.

```powershell
$env:DATABASE_URL = 'postgresql+psycopg://urbs_ensaio@127.0.0.1:55440/postgres?connect_timeout=4'
$env:URBS_TEST_POSTGRES_URL = $env:DATABASE_URL
$env:ANALISE_MODO = 'desativada'
$env:ANALISE_CENARIO_SIMULADO = 'ambas'
$env:SUPABASE_STORAGE_BUCKET = 'capturas'
$env:PYTHONPATH = $PWD.Path
```

Salve o roteiro abaixo em `.venv/urbs-ensaio-reprocessamento.py` e execute os comandos.

```powershell
.\.venv\Scripts\python.exe -u .venv\urbs-ensaio-reprocessamento.py
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m pytest -q --cov=backend
```

<details>
<summary>Roteiro Python do ensaio</summary>

```python
import json
import os
import runpy
import subprocess
import sys
from uuid import UUID

import httpx
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from backend.app.analise.infrastructure.tabelas import resultados, tentativas
from backend.app.coleta.infrastructure.postgres import capturas
from backend.app.config import Settings
from backend.app.main import criar_app


url = os.environ["DATABASE_URL"]
banco = sa.engine.make_url(url)
assert banco.get_backend_name() == "postgresql" and banco.host in {
    "127.0.0.1",
    "localhost",
}
testes = runpy.run_path("tests/integration/test_api.py")
consulta = testes["CONSULTA"]
supabase = testes["SupabaseSimulado"]()
settings = Settings(
    _env_file=None,
    database_url=url,
    supabase_url="https://supabase.example",
    supabase_publishable_key="publica-teste",
    supabase_secret_key="sb_secret_teste",
)
engine = sa.create_engine(url)
with engine.connect() as conexao:
    assert not sa.inspect(conexao).has_table("capturas"), "Use um banco de teste vazio"
command.upgrade(Config("alembic.ini"), "head")
with engine.connect() as conexao:
    print("PostgreSQL", conexao.exec_driver_sql("SHOW server_version").scalar_one())
    print(
        "Alembic",
        conexao.exec_driver_sql("SELECT version_num FROM alembic_version").scalar_one(),
    )


def app(cenario):
    config = settings.model_copy(
        update={"analise_modo": "simulada", "analise_cenario_simulado": cenario}
    )
    return TestClient(criar_app(config, transporte=httpx.MockTransport(supabase)))


def get(cliente, caminho):
    resposta = cliente.get(caminho, headers=consulta)
    assert resposta.status_code == 200, resposta.text
    return resposta.json()


def dashboard(cliente, total):
    mapas = [
        get(cliente, caminho)
        for caminho in (
            "/dashboard/mapa",
            "/dashboard/mapa?categoria=buraco",
            "/dashboard/mapa?categoria=descarte_irregular",
        )
    ]
    indicadores = get(cliente, "/dashboard/indicadores")
    print(
        "Dashboard",
        json.dumps(
            {"pontos": [len(mapa) for mapa in mapas], "indicadores": indicadores}
        ),
    )
    assert indicadores == {
        "total_capturas_com_indicios": total,
        "capturas_simuladas": total,
        "por_categoria": {"buraco": total, "descarte_irregular": total},
    }
    for mapa in mapas:
        assert [ponto["captura_id"] for ponto in mapa] == (
            [captura_id] if total else []
        )
        for ponto in mapa:
            assert ponto["origem"] == "simulada"
            assert ponto["categorias"] == ["buraco", "descarte_irregular"]


def persistido():
    with engine.connect() as conexao:
        captura = conexao.execute(capturas.select().where(capturas.c.id == uid)).one()
        historico = conexao.execute(
            tentativas.select()
            .where(tentativas.c.captura_id == uid)
            .order_by(tentativas.c.numero)
        ).all()
        vigente = conexao.execute(
            resultados.select().where(resultados.c.captura_id == uid)
        ).one()
    print(
        "Histórico",
        [
            (t.numero, t.estado, t.codigo_falha, t.origem, t.versao_modelo)
            for t in historico
        ],
    )
    print(
        "Vigente",
        (
            vigente.tentativa_numero,
            vigente.estado,
            vigente.origem,
            vigente.buraco,
            vigente.descarte_irregular,
        ),
    )
    return captura, historico, vigente


def detalhe(cliente, estado, categoria):
    d = get(cliente, f"/capturas/{captura_id}")
    verificado = (
        d["estado_analise"],
        d["origem"],
        d["buraco"],
        d["descarte_irregular"],
    )
    print("Detalhe HTTP 200", verificado)
    assert d["captura_id"] == captura_id and verificado == (
        estado,
        "simulada",
        categoria,
        categoria,
    )
    return verificado


with app("falha") as cliente:
    dashboard(cliente, 0)
    resposta = testes["enviar"](cliente, testes["jpeg"].__wrapped__())
    assert resposta.status_code == 201, resposta.text
    captura_id = resposta.json()["captura_id"]
    uid = UUID(captura_id)
    print("Captura HTTP 201", captura_id)
    testes["aguardar_situacao"](cliente, captura_id, "falha")
    falha_api = detalhe(cliente, "falha", None)
    dashboard(cliente, 0)
    captura, historico, vigente = persistido()
    (falha,) = historico
    assert (falha.numero, falha.estado, falha.codigo_falha) == (
        1,
        "falha",
        "indisponivel",
    )
    assert vigente.tentativa_numero == 1
    assert (
        vigente.estado,
        vigente.origem,
        vigente.buraco,
        vigente.descarte_irregular,
    ) == falha_api

ambiente_cli = {
    **os.environ,
    "SUPABASE_URL": str(settings.supabase_url),
    "SUPABASE_STORAGE_BUCKET": "capturas",
    "SUPABASE_PUBLISHABLE_KEY": "publica-teste",
    "SUPABASE_SECRET_KEY": "sb_secret_teste",
    "ANALISE_MODO": "simulada",
    "ANALISE_CENARIO_SIMULADO": "ambas",
}
subprocess.run(
    [sys.executable, "-m", "backend.app.analise", "reprocessar", captura_id],
    env=ambiente_cli,
    check=True,
)
_, agendadas, ainda_vigente = persistido()
assert [(t.numero, t.estado) for t in agendadas] == [(1, "falha"), (2, "pendente")]
assert ainda_vigente == vigente

with app("ambas") as cliente:
    testes["aguardar_situacao"](cliente, captura_id, "com_indicios")
    concluida_api = detalhe(cliente, "concluida", "presente")
    dashboard(cliente, 1)
    mesma_captura, historico, vigente = persistido()
    antiga, nova = historico
    assert mesma_captura == captura and antiga == falha
    assert (nova.numero, nova.codigo_falha, nova.versao_modelo) == (
        2,
        None,
        "simulador-1",
    )
    assert vigente.tentativa_numero == 2
    assert (
        nova.estado,
        nova.origem,
        nova.buraco,
        nova.descarte_irregular,
    ) == concluida_api
    assert (
        vigente.estado,
        vigente.origem,
        vigente.buraco,
        vigente.descarte_irregular,
    ) == concluida_api

engine.dispose()
```

</details>

[Tarefas da Pessoa B](TAREFAS-PESSOA-B.md) · [Contrato da API](API-PESSOA-A.md) · [README](../README.md)
