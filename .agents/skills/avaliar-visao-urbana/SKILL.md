---
name: avaliar-visao-urbana
description: Avalia modelos de visão para detectar buracos e indícios de descarte irregular nas fotos de rua do Urbs.
---

# Avaliar visão urbana

1. Prepare uma amostra fixa e autorizada. Inclua as duas categorias isoladas e juntas, cenas sem ocorrências, remendos, sombras, sacos de coleta regular e imagens ambíguas. Mantenha fotos reais e dados privados fora do Git. Antes de enviar imagens a um provedor, confira cotas, licença, retenção e uso das imagens.
2. Antes da execução, anote por foto e por categoria a referência humana como presente, ausente ou inconclusiva. Buraco significa dano visível na pista. Descarte significa indício visual de resíduos descartados irregularmente. Use inconclusivo quando a imagem não permitir distinguir, por exemplo, descarte de coleta regular.
3. Use as mesmas fotos e registre versão do modelo, configuração, identificador da foto e duração de cada análise. Grave resultado por categoria e registre falhas técnicas separadamente. Uma resposta sem achados deve representar uma análise bem-sucedida.
4. Para cada categoria, conte falsos positivos e falsos negativos entre pares com rótulos determinados. Informe o denominador avaliado, cobertura das respostas determinadas, número de inconclusivos, falhas e latência mediana. Mostre exemplos de erros e registre critérios de aceitação e limitações da amostra.
5. Vincule a classificação à captura. O dashboard usa o resultado vigente da IA. As anotações humanas da amostra servem para medir desempenho durante o desenvolvimento.
