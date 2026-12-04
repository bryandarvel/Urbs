# Pessoa D · Integração do frontend do Urbs

A primeira entrega é um fluxo que vocês consigam demonstrar com dois dispositivos. O coletor envia uma foto pelo celular e o gestor abre no notebook o ponto correspondente no mapa. A API de desenvolvimento está em [urbs-9ktb.onrender.com](https://urbs-9ktb.onrender.com).

## Por onde começar

1. Abra o arquivo HTML do protótipo no navegador. Use o atlas urbano claro como referência visual para a coleta no celular e o dashboard com mapa em destaque no notebook. Os dados do protótipo são fictícios. [Protótipo navegável](atlas-simulado.html)
2. Peça à Pessoa A a URL pública do projeto Supabase, a chave publicável e o acesso às contas de demonstração por canal privado. Informe a origem exata em que vai testar o frontend para A configurar `FRONTEND_ORIGIN` no Render. Repita esse alinhamento quando tiver a URL HTTPS publicada.
3. Faça login pelo Supabase Auth. Envie o token de acesso em `Authorization: Bearer <token>` nas chamadas à API do Urbs. Use `GET /sessao` para encaminhar cada pessoa à tela do seu perfil.
4. No celular, peça câmera e localização, mostre a prévia e permita refazer a foto. Envie o formulário por `POST /capturas`. Guarde o `captura_id` da resposta 201 e abra o detalhe por esse ID. A versão atual oferece consulta individual. Uma tela de histórico completo depende de alinhar a listagem com A. [Campos e exemplos de integração](API-PESSOA-A.md)
5. No detalhe, consulte novamente enquanto a análise estiver pendente. Carregue a imagem privada pela rota de imagem com o token da sessão. Mostre os dois resultados de categoria e identifique a origem simulada. Uma falha técnica precisa aparecer como falha de análise. [Estados e cenários](CONTRATO-VISAO.md)
6. No notebook, use a conta de consulta para carregar mapa e indicadores. Envie o filtro de categoria à rota do mapa. Os indicadores da API representam o total geral.

## Como demonstrar que a integração funcionou

Anote os três totais iniciais do dashboard. Com o simulador no cenário `ambas`, envie uma foto sintética e confira o mesmo ID no detalhe e no mapa. O esperado é um único ponto, visível em cada filtro, e acréscimo de um ao total geral e a cada categoria. Mostre a indicação de resultado simulado. A Pessoa C poderá fornecer o modelo real para um ensaio posterior.

Ao terminar, envie à Pessoa A a URL do frontend, o ID da captura de teste e o resultado observado no celular e no notebook. [Checklist de implementação](TAREFAS-PESSOA-D.md)
