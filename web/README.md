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

## Coleta em campo

A foto e os dados do disparo ficam no IndexedDB até o envio ser confirmado ou o coletor removê-los. A fila pertence à conta e ao navegador usados na captura. Limpar os dados do site também limpa a fila.

Publique a API atualizada antes deste frontend. Cada item do lote reutiliza a mesma `chave_envio` em `POST /capturas`, inclusive após perda de conexão. Com a mesma chave e conteúdo, a API devolve o mesmo identificador da captura. O reaproveitamento da chave com dados diferentes retorna HTTP 409. Clientes anteriores podem omitir a chave.
