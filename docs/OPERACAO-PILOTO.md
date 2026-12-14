# Operação do piloto do Urbs

## Responsabilidades propostas para a equipe atual

| Ação | Responsável |
| --- | --- |
| Acompanhar a API e a fila, reprocessar capturas com falha e coordenar incidentes técnicos | Pessoa A |
| Revisar migrações, privilégios, retenção e validação de recuperação do banco | Pessoa B |
| Revisar a integração e a qualidade da visão quando a análise real entrar no escopo | Pessoa C |
| Conferir acessibilidade, guiar o ensaio no aparelho e registrar problemas de interface | Pessoa D |
| Aprovar convites, revogar acesso e decidir sobre solicitações de titulares | Responsável pelo Urbs e responsável da entidade, conforme definido no piloto |

## Configuração e conferência dos convites

1. No Supabase Auth, desative **Allow new users to sign up**. Confira se a configuração pública passou a indicar `disable_signup: true` e valide o login de uma conta já autorizada. A tela pública do Urbs continua recebendo solicitações de acesso. [Configuração do Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration)
2. Em **URL Configuration**, configure a **Site URL** como `https://urbs-lac.vercel.app`, origem pública do Urbs que o Render aceita. Em **Email Templates**, use no template **Invite user** um link que entregue o token como fragmento à página de ativação. [Variáveis dos templates de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates)

   ```html
   <a href="{{ .SiteURL }}/ativar-conta#token_hash={{ .TokenHash }}">Ativar minha conta no Urbs</a>
   ```

3. Antes do envio, confira se o destinatário pode receber mensagens do projeto. O SMTP padrão limita a entrega a endereços da equipe no Supabase. Para convidar usuários externos, configure um SMTP próprio e confira se ele preserva o link sem rastreamento ou reescrita. [Entrega de e-mail do Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
4. Para o ensaio completo, registre a solicitação e envie o convite pela área administrativa do Auth a uma caixa autorizada. Valide recebimento, abertura da tela de ativação, definição de senha e rejeição do mesmo link após o uso. Confira que a conta só entra após a equipe atribuir o perfil em `app_metadata.urbs_perfil`. Registre o resultado sem copiar o link, o token ou o endereço pessoal.

## Operação e incidentes

- Confira o health do Render e, com conta de consulta autorizada, veja se a fila avança. Um health positivo confirma que a API responde. Uma consulta autenticada e a leitura de uma foto sintética conferem as integrações.
- Em uma falha isolada, anote o identificador, estado e horário e use o comando de reprocessamento do README. Deixe o resultado marcado como simulado enquanto o ambiente usar o simulador.
- Para desligar uma conta, remova seu perfil autorizado em `app_metadata.urbs_perfil` e revogue suas sessões no Auth. Confirme com a conta de ensaio que sessões antigas deixam de abrir as rotas protegidas.
- Em suspeita de exposição, restrinja a fonte do acesso, preserve os registros técnicos necessários e informe o responsável pelo tratamento. Registre o momento da ciência, os possíveis dados afetados e as ações já feitas. O responsável pelo tratamento avalia e coordena eventual comunicação com titulares e ANPD. [Comunicação de incidentes da ANPD](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis)

## Troca da credencial de banco

1. Combine uma janela de manutenção e confira as conexões e serviços que usam a base. Revogar grants e alterar políticas pode bloquear consultas enquanto a transação estiver aberta. Use a credencial administrativa para aplicar o [roteiro de permissões](sql/permissoes-runtime.sql) após as migrações.
2. Crie o login exclusivo do Render e atribua o grupo `urbs_runtime`. Guarde a senha no serviço de hospedagem. No Supavisor compartilhado, use o formato de usuário `<papel>.<referência-do-projeto>` e os dados do modo de sessão fornecidos em **Connect** no Supabase. Confira a conexão restrita antes de alterar a variável que o Render usa. [Conexão PostgreSQL do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Valide a conexão do Render com o certificado da CA do Supabase e `sslmode=verify-full`. Confira se o **SSL enforcement** está habilitado no projeto. Essa configuração pode derrubar conexões existentes do pooler, portanto coordene a alteração na janela de manutenção. Depois da mudança, confira se a sessão PostgreSQL do pooler também usa TLS. [Configuração oficial de TLS](https://supabase.com/docs/guides/platform/ssl-enforcement)
4. Rode a solicitação de acesso, a coleta com foto sintética, a análise simulada e a consulta. Confira o bloqueio de acesso direto pelos papéis públicos. Se o Render falhar na troca da credencial, restaure a configuração anterior e confirme o health e a consulta autenticada.

## Exclusão de dados mediante autorização

1. Confirme o alcance do pedido, as autorizações e se a guarda ainda é exigida. Identifique os registros pelo ID da captura ou pelo e-mail do pedido. Use o ambiente administrativo com acesso restrito.
2. Para uma captura, combine uma janela com a equipe de coleta. Pause o reenvio e remova da fila local a foto correspondente, quando ainda existir. Um reenvio depois da exclusão pode recriar o registro. No banco, confirme o ID e a `chave_imagem`, defina `capturas.disponivel_em` como `NULL` para esse ID e confirme que ele saiu das consultas. Aguarde o término do trabalho de análise que estiver em execução.
3. Remova pela API do Storage somente o objeto identificado no passo anterior e confira que a leitura pelo serviço administrativo retorna ausência. Se o bucket passar a usar versionamento, verifique também as versões anteriores do objeto. Em uma transação administrativa, exclua pelo mesmo ID em `resultados_atuais`, depois em `analise_tentativas` e por fim em `capturas`. Confira que não sobraram linhas, que o detalhe e a imagem respondem `404` e que uma captura de controle continua acessível. Se falhar em qualquer ponto, mantenha a captura indisponível, suspenda o reenvio e retome o procedimento a partir da etapa que falhou. [Exclusão de objetos no Supabase](https://supabase.com/docs/guides/storage/management/delete-objects)
4. Exclua uma solicitação de acesso encerrada conforme o prazo aprovado. Se houver uma conta vinculada, avalie e trate a revogação ou exclusão da conta separadamente. Documente a expiração dos backups com o responsável pelo ambiente.
5. Registre quem autorizou e executou, o horário, o alcance e o resultado, sem replicar foto, credenciais ou dados desnecessários no chamado.

## Ensaio em celular físico

1. Use a URL HTTPS do ambiente e uma conta de coletor de teste. Fotografe um local autorizado sem pessoas ou placas, permita câmera e localização e confirme se a captura tem hora e posição coerentes.
2. Salve pelo menos duas fotos na fila. Ative o modo avião, tente enviar e confira se as fotos continuam na fila.
3. Reconecte, reabra a página e envie o lote. Confira mensagens de estado, acessibilidade do fluxo por toque e, com a conta de consulta no computador, a existência de um único registro por foto e a origem simulada.
4. Anote navegador, aparelho, horário e resultado. Faça também um percurso com teclado, um com leitor de tela e um com zoom de 200%, incluindo envio inválido, fila e leitura das ocorrências pela lista.
