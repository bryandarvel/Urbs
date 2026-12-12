# Privacidade e regras de uso do piloto

Minuta para aprovação pelo responsável pelo Urbs e pela entidade participante. Identidade do controlador, canal de contato, prazos de guarda, bases legais e fornecedores precisam ser confirmados antes da publicação.

## Aviso de privacidade proposto

O Urbs ajuda equipes autorizadas a registrar e consultar ocorrências urbanas. A solicitação de acesso usa nome e e-mail para avaliar o pedido e, quando aprovado, enviar um convite. Durante a coleta, o Urbs registra a foto, a data e a hora, a localização e a precisão informada pelo aparelho. A captura fica vinculada à conta que a enviou. A equipe autorizada consulta os registros e os indícios de ocorrência no mapa.

Fotos pendentes ficam guardadas no navegador do aparelho até a confirmação do envio, a remoção pela pessoa coletora ou a limpeza dos dados do site. O navegador armazena a sessão para manter o acesso entre visitas. Em um aparelho compartilhado, encerre a sessão e confira se há fotos pendentes antes de repassar o dispositivo.

O Supabase autentica as contas e guarda o banco e as fotos. O Render executa a API e a Vercel serve a interface. O OpenStreetMap fornece a camada base do mapa. Antes de incluir um fornecedor de visão computacional, o Urbs deve informar seu papel e validar as condições de tratamento das imagens.

Para solicitar informação, correção ou exclusão, escreva para **[canal aprovado]**. A solicitação será analisada pelo **[responsável pelo tratamento]** conforme a finalidade do registro e as obrigações aplicáveis.

### Texto junto ao formulário

Usamos seu nome e e-mail para avaliar a solicitação e enviar o convite se o acesso for aprovado. Consulte o aviso de privacidade para saber como tratamos esses dados e como falar com a equipe.

## Inventário para aprovação

| Dados | Finalidade e quem acessa | Proposta para validar |
| --- | --- | --- |
| Nome, e-mail, data do pedido | Avaliar e responder à solicitação. Acesso da equipe que administra convites. | Aprovar a base legal para triagem. Definir prazo para excluir pedidos encerrados e pedidos abandonados. |
| E-mail, perfil e sessão | Autenticar e distinguir coletor de consultor. Auth gerenciado, token no armazenamento do navegador. | Definir quem aprova, revisa e revoga contas. Definir prazo de guarda após encerramento do piloto. |
| Foto, coordenadas, precisão, horário e conta associada | Registrar e interpretar ocorrências. O coletor consulta suas próprias fotos, e o consultor tem acesso à base do ambiente do piloto. | Validar necessidade da precisão, finalidade pública ou outra base aplicável e prazo de guarda, inclusive em backups. |
| Fotos e metadados pendentes | Permitir envio posterior, a partir do aparelho da pessoa coletora. | Orientar sobre aparelho compartilhado e excluir o que deixar de ser necessário antes do envio. |
| Logs técnicos de hospedagem e aplicação | Diagnosticar falhas e investigar incidentes. Acesso da operação. | Definir acesso, retenção e descarte por fornecedor. Evitar registrar tokens, imagens e endereços completos. |

## Procedimento de guarda e compartilhamento

1. Fotografe o ponto da rua e evite enquadrar pessoas, placas e detalhes de imóveis. Se algum elemento identificável entrar na imagem, restrinja a consulta e revise esse elemento antes de compartilhar. Registre apenas a ocorrência necessária ao levantamento.
2. Encaminhe pedidos de correção e exclusão ao responsável. Confirme a identidade de forma proporcional, localize a captura e relacione foto, metadados e tentativas de análise. Verifique a obrigação de guarda antes de excluir. Após autorização, use a rotina administrativa para apagar os dados e o objeto privado, verificar a remoção e anotar somente a evidência necessária.
3. Documente a região, as contas e os destinatários autorizados para o piloto. Antes de habilitar outra organização na mesma base, verifique o isolamento em todas as consultas e na leitura de imagens.
4. Mantenha o crédito do OpenStreetMap. Registre a fonte e a licença dos demais assets, inclusive a textura do globo e o material de demonstração, antes da publicação externa.

### Inventário dos materiais em uso

| Material | Fonte e situação |
| --- | --- |
| Mapa de fundo do dashboard | Tiles do OpenStreetMap, com crédito e link no mapa. A aplicação solicita os tiles do recorte exibido. O serviço tem disponibilidade por melhor esforço e não permite pré-carregamento em massa nem uso offline. |
| Foto de fundo da prévia de login | Arquivo hospedado em `images.unsplash.com`, usado só na rota de demonstração do login. Confirmar a página e a autoria da foto antes de reutilizar fora dessa prévia. [Licença do Unsplash](https://unsplash.com/license) |
| Marca Urbs e pictogramas do dashboard | Marca fornecida ao projeto e pictogramas desenhados para o Urbs. Registrar a autorização da marca junto dos materiais de identidade. |
| Texturas `terra.jpg` e `terra-relevo.png` | Arquivos locais utilizados na landing e no globo do login. A origem e a licença não estão documentadas no repositório. Confirmar a procedência com quem forneceu os assets ou substituí-los por materiais de licença verificada antes do piloto. |
| Fotos de rua | Conteúdo enviado pela equipe de campo. Aplicam-se as regras de captura, guarda, acesso e revisão acima. |

## Termos de uso propostos para o piloto

O acesso é individual e concedido por convite para a finalidade do levantamento. A pessoa coletora registra apenas ocorrências ligadas ao trabalho autorizado. A pessoa consultora usa os resultados para orientar a triagem e confere as evidências antes de tomar decisões. Na demonstração, resultados simulados são identificados na interface.

A equipe gestora revisa a lista de contas, revoga acessos quando a atividade termina e recebe pedidos de suporte e relatos de uso indevido pelo **[canal aprovado]**. O instrumento do piloto deve definir as responsabilidades da organização e do Urbs, a guarda, os fornecedores, o prazo do piloto e a destinação dos dados ao encerrá-lo. A política de reembolso será avaliada quando houver cobrança aplicável.

## Referências

- [Lei Geral de Proteção de Dados](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)
- [Guia da ANPD sobre tratamento pelo poder público](https://www.gov.br/saude/pt-br/acesso-a-informacao/lgpd/publicacoes/guia-orientativo-tratamento-de-dados-pessoais-pelo-poder-publico)
- [Guia da ANPD sobre cookies e tecnologias similares](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais)
- [Política de tiles do OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)
