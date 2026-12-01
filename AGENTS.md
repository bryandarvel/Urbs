# Instruções para agentes

Leia `CONTEXTO.md` para entender o produto e `Skills.md` para escolher um roteiro de trabalho. Estas instruções se aplicam ao repositório inteiro.

## Limites dos módulos

- `coleta` é responsável pela captura e pelo registro geográfico da foto.
- `analise` registra a execução do modelo e suas sugestões vinculadas à captura.
- `revisao` guarda a decisão humana e as categorias validadas, preservando as sugestões originais.
- `consultas` compõe leituras para o mapa e os indicadores a partir dos registros revisados.

Dentro de cada módulo de escrita, `domain` contém regras puras, `application` coordena casos de uso e define os contratos de que precisa, `infrastructure` implementa persistência e serviços externos, e `api` traduz requisições e respostas HTTP. Mantenha FastAPI, banco e SDKs fora do domínio. Use identificadores para referenciar registros de outros módulos. Organize o site por funcionalidade em `web/src/features/`.

## Ao implementar

Trabalhe em incrementos que possam ser demonstrados. Verifique o fluxo alterado e informe o que foi efetivamente testado. Identifique dados simulados nas demonstrações. Mantenha fotos reais, credenciais e chaves fora do Git. Confirme limites de uso antes de adotar um serviço externo.
