# Prontidão do Urbs

## Banco e solicitação de acesso

- A conferência encontrou no Supabase os 11 identificadores retornados pelo mapa do Render. O SQL da revisão `0003_solicitacoes_acesso` foi revisado antes da execução. A revisão cria uma tabela com RLS e não modifica as tabelas de capturas.
- A revisão `0003` foi aplicada. O Render devolveu `202` em duas solicitações sintéticas com o mesmo e-mail e o banco registrou apenas uma linha. O registro sintético foi removido depois do teste. Se houver rollback da aplicação, a tabela pode permanecer. O downgrade da migração exclui a tabela e suas solicitações.
- As contas de teste já provisionadas continuam sendo a referência para o ensaio atual. O cadastro direto estava habilitado na última leitura do Auth. Ainda faltam a alteração no painel, a conferência do template e o ensaio de um convite entregue a uma caixa autorizada.
- No Supabase vinculado ao Render, gerei um convite sintético sem envio de e-mail. A primeira verificação retornou `200` e a segunda, com o mesmo token, `403`. A conta definiu senha e fez login, mas recebeu `403` do Render por falta de perfil. A conta temporária foi removida. [Geração de convites](https://supabase.com/docs/reference/javascript/auth-admin-generatelink)
- No Render publicado, `/sessao` respondeu `401` sem token e `403` para a conta temporária sem perfil. Com o mesmo token, a sessão passou a responder `200` após atribuir o perfil de coletor e voltou a responder `403` após revogá-lo. O acesso a `/dashboard/processamento` também foi negado. A conta temporária foi removida ao fim do ensaio.

## Processamento de imagens

- O commit `877077e` da `main` introduziu o modo opcional `yolo` e o peso `orbis.pt`. A branch de prontidão carrega Ultralytics apenas ao ativar esse modo. Na demonstração desta etapa, use `ANALISE_MODO=simulada`. A avaliação e o deploy do YOLO ficam para a etapa de visão computacional.

- O repositório permite Pillow 13 e a venv foi atualizada de 12.3.0 para 13.0.0. Os testes cobrem gravação e leitura de JPEG, PNG e WebP, arquivo inválido, limites de bytes e pixels, reenvio sem duplicação e análise simulada.
- A consulta local ao OSV encontrou avisos para Pillow 12.3.0 e retornou sem avisos para os 41 pacotes instalados após a atualização. Essa evidência se refere à venv local. Ainda falta confirmar a versão instalada no Render após a publicação. [Notas do Pillow 13](https://pillow.readthedocs.io/en/stable/releasenotes/13.0.0.html)

## Banco, privilégios e piloto

- O cliente PostgreSQL local chegou ao Supavisor com TLS e `sslmode=require`. O PostgreSQL reportou `ssl=false` no trecho do pooler até o servidor. A validação ponta a ponta e a checagem de certificado no cliente ficam para a troca da credencial. O bucket foi confirmado como privado. [TLS no PostgreSQL do Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement)
- As quatro tabelas do Urbs estão com RLS habilitada, sem políticas para acesso público. O catálogo do Supabase ainda mostra grants de tabela para `anon` e `authenticated`. A Data API retornou `503 PGRST002`, que por si só não confirma a configuração do painel. O roteiro de permissões foi atualizado para revogar esses grants nas tabelas da aplicação.
- No Render, usei duas contas de coleta e uma de consulta já autorizadas. Dois envios do mesmo JPEG sintético retornaram o mesmo ID. A imagem pôde ser lida pelo coletor responsável e pelo consultor (`200`), mas a API negou o acesso ao outro coletor (`404`) e à sessão ausente (`401`). A URL pública do Storage não serviu a imagem e a Data API respondeu `503` com a conta coletora. O detalhe registrou origem simulada. Removi o objeto pela API do Storage, confirmei sua ausência e excluí o registro de teste. O detalhe então respondeu `404`.
- O consultor enxerga as capturas de toda a base. Para um piloto de uma organização, documente a entidade e as contas que podem consultar. Antes de compartilhar a mesma base entre organizações, implemente e teste o isolamento em capturas, fotos, consultas, fila e processamento.
- A credencial de migração deve ficar em ambiente administrativo. O roteiro [permissões do runtime](sql/permissoes-runtime.sql) cria o papel de grupo sem login depois das migrações. Crie um login exclusivo para o Render sem atributos administrativos, atribua apenas `urbs_runtime` e defina a senha pelo fluxo seguro do provedor. Teste o login em TLS e os quatro fluxos de escrita e leitura antes de trocar `DATABASE_URL` no Render. Mantenha a conexão administrativa exclusivamente no ambiente de migração. Em caso de falha na troca, restaure a configuração anterior do Render e confira o health e uma consulta autenticada.
- Em PostgreSQL 18 descartável, executei solicitação, coleta, análise simulada e consulta com o papel restrito. O banco bloqueou criação de tabela, exclusão de captura e leituras administrativas. Em um segundo ensaio, simulei os grants públicos observados no Supabase e rodei o roteiro atualizado duas vezes. Ele retirou o acesso direto de `anon` e `authenticated` às quatro tabelas e preservou consulta e registro de solicitação pelo papel restrito. A aplicação do roteiro no Supabase e a troca da credencial do Render seguem pendentes.
- A rota pública aceita até 10 solicitações por cliente e 100 no processo em uma janela de 60 segundos. O excesso recebe `429` e `Retry-After`. A aplicação usa o endereço entregue pelo servidor ASGI. Confirme a cadeia de proxies no Render. Se houver várias instâncias, migre o contador para um armazenamento compartilhado. O cadastro limita o corpo a 4 KiB. O upload limita o multipart a uma foto, cinco campos e tamanho total de 8 MiB mais 64 KiB.
- O build local passou por globo, login demo e mapa com tiles sob a CSP em modo de bloqueio, sem violações observadas. Na configuração da Vercel a CSP está em modo de relatório. Antes de ativar o bloqueio em produção, repita com a autenticação real, a captura, a leitura de fotos e o convite.

## Privacidade e operação

- [Minuta de privacidade e termos](PRIVACIDADE-PILOTO.md) com textos, inventário, regras de compartilhamento e campos que dependem de aprovação do responsável. A tela de solicitação explica o uso dos dados.
- Auditoria com axe e Edge no build local em 390 e 1440 px, cobrindo landing, login, cadastro, coleta e consulta com dados simulados. Aumentei o botão de mostrar senha para 44 px e localizei os controles de zoom do mapa. A nova varredura não retornou violações automáticas nas regras A/AA selecionadas. Áreas sobre imagens e gradientes e os controles de zoom receberam indicações de revisão manual. O cadastro também foi testado por teclado a 320 px.
- No detalhe da captura, a imagem usa o código curto no texto alternativo e referencia o resultado textual, que inclui as categorias e a origem simulada quando aplicável. O botão de ampliar já identifica a ação, por isso sua miniatura é decorativa. A foto ampliada informa o horário da coleta. O TypeScript e o build passaram. Ainda falta testar a leitura dessas informações com leitor de tela. [Orientação sobre alternativas textuais](https://www.w3.org/WAI/tutorials/images/)
- Conferi o contraste de cores sólidas da interface. Texto secundário no azul mais claro do rodapé teve relação de 7,88:1, e o texto principal sobre o carvão teve 15,28:1. Fundos variáveis do globo e do mapa ainda precisam de verificação visual em estados diferentes.
- Em celular emulado com câmera e GPS sintéticos, três fotos entraram na fila, uma foi removida, o envio sem conexão preservou as duas restantes e o reenvio esvaziou a fila após a confirmação simulada. O ensaio em aparelho físico permanece pendente.
- O workflow do PR executou testes, build, auditoria de dependências e procura por segredos. As checagens passaram na primeira revisão do PR.
- A suíte de 33 testes também passou com `URBS_TEST_POSTGRES_URL` em PostgreSQL 18 descartável, incluindo migração, reenvio, isolamento da foto e fila concorrente.
- [Operação do piloto](OPERACAO-PILOTO.md) registra responsabilidades propostas, procedimentos de revogação, incidentes, exclusão e ensaio com aparelho físico.
- Em PostgreSQL 18 descartável, validei a ordem de exclusão com dois registros sintéticos. A captura retirada ficou fora do mapa, o detalhe e a foto retornaram `404`, o reprocessamento foi bloqueado e a exclusão preservou o outro registro. A exclusão do objeto foi simulada em memória. Também verifiquei a remoção de uma solicitação sintética pelo e-mail.
- Comparei o SHA-256 das duas texturas do globo com os arquivos do pacote `three-globe@2.45.2` e confirmei a autoria da imagem de prévia no Unsplash. O inventário registra as fontes e a confirmação de direitos que ainda falta para o relevo.
- A documentação OpenAPI permanece disponível para desenvolvimento. Use `API_DOCUMENTACAO=false` no Render antes do piloto. As rotas operacionais não dependem de Swagger ou ReDoc.

## Evidências que faltam

- Configuração administrativa de convite e entrega de um e-mail real.
- Versão instalada do Pillow, limites de abuso e credencial de execução no Render. Validação da CSP com login e fotos no ambiente publicado.
- Aprovação do aviso de privacidade e dos termos, procedimento de guarda, exclusão, revisão de imagens e resposta a incidentes.
- Verificação de acessibilidade com leitor de tela e ensaio em celular físico com câmera, GPS e reenvio após perda de conexão.
