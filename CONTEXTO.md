# Contexto do projeto

Quatro estudantes têm uma semana para demonstrar um levantamento urbano. A prefeitura é o cliente do cenário. Um teste com uma prefeitura real é uma etapa futura.

## Fluxo da demonstração

1. O coletor tira a foto pela câmera do site. Ao disparar, o site solicita a posição do aparelho. Se não obtiver uma leitura próxima ao horário do disparo, o coletor precisa refazer a captura no local.

2. A aplicação guarda a foto, o horário da captura, latitude, longitude e precisão estimada numa fila do navegador vinculada à conta. O ponto representa a posição do aparelho durante a captura. O coletor pode revisar, remover e enviar as pendentes em lote quando tiver conexão. A fila persiste neste navegador até o envio, a remoção manual ou a limpeza dos dados do site.

3. A visão computacional analisa a foto automaticamente. Buraco e possível descarte irregular de lixo são categorias independentes. Cada uma pode estar presente, ausente ou inconclusiva. Falha técnica e análise pendente têm estados próprios.

4. O dashboard consome o resultado vigente da IA assim que fica disponível. Uma captura com pelo menos uma categoria presente aparece uma vez no mapa e soma uma a cada categoria presente.

5. O gestor consulta o mapa e filtra registros por categoria no computador. Os indicadores representam capturas com indícios detectados pela IA. Fotos diferentes podem retratar o mesmo problema.

Na demonstração, o perfil `coletor` envia fotos e consulta as próprias capturas. O perfil `consulta` tem acesso de leitura ao dashboard e aos detalhes pontuais. As imagens ficam privadas. Amostras anotadas por pessoas servem para medir a qualidade do modelo durante o desenvolvimento.

## Responsabilidades

- A implementa coleta, autenticação, análise automática e consultas.
- B é responsável pela modelagem do banco e pela revisão técnica das alterações de A.
- C seleciona e avalia o modelo de visão e entrega o componente de inferência.
- D desenvolve o frontend responsivo e o dashboard.

## Escolhas iniciais

A API usa Python e FastAPI e será hospedada no Render. Supabase fornece autenticação, PostgreSQL e Storage privado. O frontend React será servido em HTTPS. A equipe prioriza planos gratuitos. O provedor de mapa e o modelo visual ainda precisam ser escolhidos. A equipe começa sem acervo de imagens e sem experiência em visão computacional.

O executor roda com a API quando a análise está habilitada. Ele guarda o histórico e publica automaticamente o desfecho mais recente no banco. A demonstração pode usar um simulador com origem identificada enquanto a Pessoa C prepara o modelo.

## Trabalhos futuros

Avaliar vegetação visível e sua relação com calor urbano, investigar pavimentação e acessibilidade e experimentar coleta por drone. Avaliar temperatura requer medições além das imagens.
