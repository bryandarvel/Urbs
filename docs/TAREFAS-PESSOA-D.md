# Urbs | Pessoa D · Frontend e design

Sua entrega é o site responsivo do Urbs. No celular, o coletor fotografa e envia um registro com localização. No computador, o perfil de consulta acompanha os resultados da IA, o mapa e os indicadores. Organize o frontend em React por funcionalidade em `web/src/features/`.

## Design e integração

- [ ] **Desenhar o percurso de login, coleta, detalhe da captura e dashboard.** Priorize a coleta no celular e a consulta no computador. Defina estados de envio, carregamento, erro e resultado vazio.
- [ ] **Usar os contratos do backend.** A Pessoa A entrega autenticação, upload, imagem privada, estados da análise, detalhe, mapa e indicadores. Use as respostas simuladas identificadas durante o desenvolvimento. [Contrato da API](API-PESSOA-A.md) · [Cenários da visão](CONTRATO-VISAO.md#ensaios-para-a-pessoa-d)
- [ ] **Implementar login e navegação por perfil.** Mostrar a coleta e as próprias capturas ao coletor. Mostrar o dashboard e os detalhes em modo de leitura ao perfil de consulta. Tratar sessão expirada e acesso negado.

## Telas e ensaio

- [ ] **Implementar a coleta no celular.** Pedir câmera e localização, mostrar prévia e permitir refazer a foto. Enviar imagem, latitude, longitude, precisão em metros e horário com fuso. Informar a confirmação da captura quando a API devolver seu ID e orientar em caso de falha ou de permissão negada.
- [ ] **Implementar o detalhe da captura.** Obter a imagem autorizada e exibir a localização, o estado da análise e as categorias detectadas. Diferenciar pendência, falha, inconclusivo, sem achados e com indícios. Atualizar o detalhe quando o resultado chegar.
- [ ] **Implementar mapa, filtros e indicadores.** Usar os resultados vigentes da API. Mostrar um ponto por captura com indícios e filtros para buraco e descarte irregular. Identificar dados simulados. Usar texto para comunicar categorias e estados, com contraste e foco de teclado.
- [ ] **Publicar o frontend em HTTPS.** Alinhar com A a URL da API do Render e a origem autorizada. Documentar a execução local e o acesso à demo. Usar apenas a configuração pública do Supabase no navegador.
- [ ] **Testar com as duas contas da demo.** No celular real, conferir câmera, GPS e envio. No notebook, abrir a mesma captura, acompanhar a análise automática e conferir se mapa e contagens refletem o resultado do modelo real. Usar falhas e resultados simulados identificados nos testes de interface.
