# Instruções do Urbs

Leia [CONTEXTO.md](CONTEXTO.md) para entender a demonstração e consulte [Skills.md](Skills.md) para escolher o roteiro de trabalho. Estas instruções se aplicam ao repositório inteiro.

## Desenvolvimento

- `coleta` captura, registra as coordenadas e confirma o arquivo privado. `analise` reivindica tentativas, chama o modelo e publica o resultado vigente. `consultas` fornece detalhe, mapa, filtros e indicadores a partir desse resultado.
- Nos módulos de escrita, mantenha as regras puras em `domain`, os casos de uso e contratos em `application`, a persistência e os serviços externos em `infrastructure` e as rotas HTTP em `api`. Mantenha FastAPI, banco e SDKs fora do domínio e use IDs nas referências entre módulos.
- A é responsável pelo backend, da coleta às consultas. B modela o banco e revisa código e migrações. C seleciona, avalia e entrega o modelo de visão. D desenvolve o frontend, organizado por funcionalidade em `web/src/features/`.
- Mantenha fotos reais, credenciais e chaves fora do Git. Identifique resultados simulados na demonstração e confirme limites e condições de uso antes de enviar imagens a um provedor externo.
- Faça mudanças demonstráveis, use português brasileiro na documentação e nas mensagens aos usuários e registre os cenários que executou.

## Comandos do projeto

Na raiz do repositório, com a venv ativa, use os comandos abaixo. O [README](README.md) explica a instalação, o PostgreSQL de teste e a configuração da execução.

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q --cov=backend
python -m ruff check backend tests
python -m pyright --pythonpath .\.venv\Scripts\python.exe backend
```

Para revisar o SQL gerado, use `python -m alembic upgrade head --sql`. Use `python -m alembic upgrade head` no banco de desenvolvimento configurado para a tarefa. Para iniciar a API, use `python -m uvicorn backend.app.main:criar_app --factory`.

## Fluxo no GitHub

Revise `git status --short` e o diff antes de entregar. Inclua apenas os arquivos relacionados à tarefa. Quando a tarefa incluir publicação, use uma branch para revisão antes da integração à `main`.
