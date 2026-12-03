# Urbs | Pessoa C · Visão computacional

Sua entrega é um componente que recebe uma foto de rua e devolve classificações independentes de buraco e possível descarte irregular. Você escolhe e avalia o modelo. A Pessoa A conecta o componente ao backend e mantém o fluxo da coleta às consultas. [Contrato de visão](CONTRATO-VISAO.md) · [Tarefas da Pessoa A](TAREFAS-PESSOA-A.md)

## Contrato e escolha do modelo

- [ ] **Confirmar a integração com a Pessoa A.** Conferir o contrato do adaptador, os formatos e o tamanho aceitos, o local da inferência e o prazo da resposta. Use os exemplos do simulador para alinhar o retorno com A e com a [Pessoa D](TAREFAS-PESSOA-D.md).
- [ ] **Definir o significado de cada resultado.** Avaliar `buraco` e `descarte_irregular` separadamente como presente, ausente ou inconclusivo. Uma foto pode ter as duas categorias ou apenas uma. “Sem achados” significa que a inferência terminou e ambas foram avaliadas como ausentes. Uma imagem ambígua pode dar resultado inconclusivo em uma categoria e determinado na outra. Timeout, falta de cota e resposta inválida são falhas técnicas. Confirmar os nomes dos campos e estados com A.
- [ ] **Testar candidatos gratuitos com uma chamada pequena.** Priorizar opções com pesos prontos ou API gratuita. Confirmar versão, licença, requisitos de hardware ou cota, retenção e uso da imagem pelo provedor. Medir uma chamada no ambiente previsto para a demo e documentar qual modelo usar e qual alternativa faz sentido se ele ficar indisponível.

## Avaliação e entrega

- [ ] **Preparar uma amostra de fotos com referência humana antes de rodar os modelos.** Incluir buracos, resíduos, as duas categorias juntas, cenas sem ocorrências e casos ambíguos. Usar exemplos difíceis como remendos, poças, sombras e sacos de coleta regular. Identificar cada imagem e anotar separadamente o esperado em cada categoria. Manter fotos reais e chaves fora do Git. Seguir o [roteiro de avaliação do Urbs](../.agents/skills/avaliar-visao-urbana/SKILL.md).
- [ ] **Comparar os resultados usando a mesma amostra.** Registrar modelo, versão, configuração e duração por imagem. Contar falsos positivos e falsos negativos por categoria entre resultados determinados, lembrar de informar quantos casos entraram na comparação e registrar inconclusivos e falhas à parte. Guardar exemplos de erros e a justificativa da escolha.
- [ ] **Entregar um exemplo reproduzível à Pessoa A.** Incluir instruções de instalação ou acesso, a configuração necessária por ambiente, uma chamada com imagem de teste e exemplos de respostas válidas e de falha. Entregar o componente com a interface combinada para A ativar o modelo.
- [ ] **Validar a integração com o grupo.** Acompanhar a captura até a classificação do modelo real e conferir se o dashboard exibe o resultado automaticamente. Conferir com A se falhas têm estado próprio e se o reprocessamento atualiza o resultado vigente.

**Critério de aceite.** A Pessoa A consegue executar uma análise de imagem com a configuração documentada e interpretar as duas categorias e os erros. A equipe tem o resultado da avaliação, conhece os limites do modelo e consegue usar a inferência real no ensaio.
