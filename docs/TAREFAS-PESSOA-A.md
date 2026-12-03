# Urbs | Pessoa A · Infraestrutura, coleta e dashboard

Você é a Pessoa A. Sua entrega liga a coleta, a análise automática e as consultas ao dashboard. A Pessoa B modela o banco e revisa a implementação. Os contratos estão no [guia de integração](API-PESSOA-A.md).

## Base e coleta

- [x] **Preparar a base FastAPI e as migrações.** Documentar como instalar, migrar, testar e iniciar pelo PowerShell. Aplicar a migração nos testes locais e gerar o SQL PostgreSQL.
- [x] **Implementar upload e leitura da captura.** Validar foto, localização e horário com fuso. Devolver o ID após persistir o arquivo e o registro. Permitir leitura autenticada dos metadados e da imagem.
- [x] **Publicar capturas disponíveis para análise.** A confirmação no banco torna a captura visível ao executor. Entregar a operação interna de leitura e testar a passagem com fotos sintéticas.
- [ ] **Provisionar e testar acessos reais.** Configurar as contas `coletor` e `consulta`. Migrar o PostgreSQL de desenvolvimento, criar o bucket privado e verificar autenticação, upload, leitura após reinício e recuperação de falhas no Supabase hospedado. Os cenários locais usam o provedor simulado.

## Processamento, consultas e ambiente da demo

- [x] **Integrar o executor e o simulador.** Reivindicar fotos disponíveis, ler o arquivo privado, classificar automaticamente e tratar falhas. Acompanhar a concordância da Pessoa C com o [contrato de visão](CONTRATO-VISAO.md).
- [x] **Registrar o histórico e reprocessar.** Implementar a migração incremental e a publicação do resultado vigente por captura. Encaminhar a [modelagem proposta](TAREFAS-PESSOA-B.md) à Pessoa B para aceite técnico.

- [x] **Entregar mapa e filtros.** Retornar uma vez cada captura cuja análise vigente tenha pelo menos um indício detectado. Filtrar por categoria e identificar resultados simulados.
- [x] **Entregar e testar indicadores.** Uma captura com duas categorias soma uma no total e uma em cada categoria. Quando a análise é reprocessada, o mesmo ponto e as contagens refletem o resultado vigente.
- [ ] **Publicar a API no Render.** As instruções estão no README. Configurar as variáveis e a origem do frontend HTTPS quando os ambientes da demo estiverem identificados.
- [ ] **Executar o aceite com o grupo.** Enviar uma foto do celular, conferir estado e imagem e verificar o resultado do modelo real no mapa. Simular separadamente uma falha e conferir com B o reprocessamento da mesma captura.
