# Modelagem e revisão técnica — Pessoa B

Status: proposta de modelagem e revisão estática do commit 430ce3df7f8d4704c1dab101ad651063261c8c32. Os testes PostgreSQL e a verificação no projeto Supabase ainda precisam ser executados antes do aceite.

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
| Check de tentativa | numero > 0 | Reserva números positivos e crescentes pelo executor. |
| Checks de estado e categorias | ciclo temporal, origem, código de falha e valores de cada classificação | Bloqueia combinações inválidas e diferencia ausência de achados de resposta inconclusiva/falha. |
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
- Semântica para documentar/confirmar: a tarefa descreve “interrompida” como estado, enquanto 0002 implementa falha com codigo_falha='execucao_interrompida'. A restrição atual comporta os quatro estados indicados na tabela acima. Confirmar com Pessoa A se a representação por código de falha é o contrato aceito.
- Downgrade remove analise_tentativas e tentativa_numero, portanto descarta o histórico e vínculo introduzidos em 0002. Fazer rollback somente se essa perda for aceitável no banco descartável.

## Validação e evidências

A inspeção documental confirmou que o repositório contém testes para:
- migração a partir de 0001 com capturas, resultado concluído, pendente e captura sem resultado;
- FK rejeitando resultado que aponta para tentativa/captura inexistente;
- tentativa concorrente única, recuperação do lease e rejeição da publicação tardia;
- reprocessamento sem duplicar o ponto, com duas categorias contadas uma vez cada;
- falha posterior substituindo o resultado vigente sem apagar o histórico.

**Execução ainda pendente:** não foi possível clonar o repositório neste ambiente porque a resolução de github.com está bloqueada. Não executei os testes, Alembic nem verifiquei RLS no Supabase. Configure URBS_TEST_POSTGRES_URL para PostgreSQL descartável conforme README, rode os testes de integração e a suíte completa, e registre aqui saída, versão do servidor e confirmação do teste de acesso com role sem privilégios. Este documento não declara aceite até essas verificações serem realizadas.
