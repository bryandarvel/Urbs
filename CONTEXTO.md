# Contexto do projeto

Quatro estudantes têm uma semana para demonstrar um levantamento urbano. A prefeitura é o cliente do cenário. Um teste com uma prefeitura real é uma etapa futura.

## Fluxo da demonstração

1. O coletor abre o site no celular, autoriza câmera e localização e confere a foto antes de enviar. A coleta é online.

2. A aplicação guarda a foto, o horário da captura, latitude, longitude e precisão estimada. O ponto representa a posição do aparelho durante a captura.

3. Um modelo visual sugere buraco, possível descarte irregular de lixo, ambas as categorias ou nenhuma. Uma análise inconclusiva ou que falhou precisa ser distinguida de uma análise sem achados.

4. Uma pessoa inspeciona a imagem e confirma, corrige ou rejeita as sugestões.

5. O gestor consulta o mapa e filtra registros por categoria no computador. Cada contagem representa registros confirmados. Fotos diferentes podem retratar o mesmo problema.

## Escolhas iniciais

Python é requisito. FastAPI e React são as referências iniciais para API e site. Priorizar serviços gratuitos. Banco, armazenamento, provedor de mapa e modelo visual ainda precisam ser escolhidos. A equipe começa sem acervo de imagens e sem experiência em visão computacional.

## Trabalhos futuros

Avaliar vegetação visível e sua relação com calor urbano, investigar pavimentação e acessibilidade e experimentar coleta por drone. Avaliar temperatura requer medições além das imagens.