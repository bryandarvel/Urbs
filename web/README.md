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
