# Urbs Web

Frontend responsivo para coleta e consulta das capturas do Urbs.

## Executar localmente

```powershell
cd .\web
npm install
npm run dev
```

Por padrão, `VITE_USE_FIXTURES=true` usa dados e contas locais de demonstração:

- Coletor: `coletor@demo.urbs` / `coleta123`
- Consulta: `consulta@demo.urbs` / `consulta123`

Os dados simulados ficam apenas no navegador e aparecem identificados na tela.

## Conectar à API

Copie `.env.example` para `.env.local` e configure:

```env
VITE_USE_FIXTURES=false
VITE_API_URL=http://127.0.0.1:8000
VITE_SUPABASE_URL=https://<projeto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<chave-publicavel>
```

No navegador, use apenas a chave publicável do Supabase. Não coloque a chave secreta do Supabase nem credenciais administrativas no frontend.

## Cadastro e ativação por convite

Em `/cadastro`, o visitante envia nome e e-mail. A API registra uma solicitação por e-mail em `solicitacoes_acesso`. A solicitação não cria credenciais. No modo simulado, a tela demonstra o formulário sem gravar os dados.

Para preparar o ambiente, aplique `alembic upgrade head` antes de publicar o frontend. No Supabase Auth, desative o cadastro direto de usuários, mantenha o acesso por e-mail e senha e aponte a **Site URL** para a URL pública do Urbs. Configure o SMTP do projeto para enviar a destinatários externos. Edite somente o template **Invite user** para incluir este link e desative o rastreamento de cliques para preservar a URL.

```html
<a href="{{ .SiteURL }}/ativar-conta#token_hash={{ .TokenHash }}">Ativar minha conta no Urbs</a>
```

Consulte `solicitacoes_acesso` com acesso administrativo. Após aprovar um pedido, envie o convite pelo Supabase Auth para o e-mail aprovado e defina `app_metadata.urbs_perfil` na conta convidada com a API administrativa. Os valores aceitos são `coletor` e `consulta`. O perfil continua sendo obrigatório na API para abrir a plataforma.

No ensaio de publicação, confirme que uma solicitação por si só não entra no Urbs. Aceite um convite de teste, defina a senha, entre com o mesmo e-mail e confirme a rota do perfil. Abra o mesmo convite de novo e confirme que ele foi recusado. O link funciona no navegador que o destinatário usar para abrir o e-mail.

Referências do Supabase [templates de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates) e [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

## Coleta em campo

A foto e os dados do disparo ficam no IndexedDB até o envio ser confirmado ou o coletor removê-los. A fila pertence à conta e ao navegador usados na captura. Limpar os dados do site também limpa a fila.

Publique a API atualizada antes deste frontend. Cada item do lote reutiliza a mesma `chave_envio` em `POST /capturas`, inclusive após perda de conexão. Com a mesma chave e conteúdo, a API devolve o mesmo identificador da captura. O reaproveitamento da chave com dados diferentes retorna HTTP 409. Clientes anteriores podem omitir a chave.
