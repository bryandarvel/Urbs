# Roteiros de desenvolvimento com IA

Use estes roteiros como contexto nos pedidos ao assistente. São orientações do projeto para a equipe.

## Implementar coleta

Comece pelo envio de uma única foto. Valide coordenadas, preserve horário e precisão e trate permissão negada ou falha no envio. No celular da demonstração, confira se a imagem e o ponto consultados correspondem à captura.

## Avaliar visão computacional

Separe exemplos das duas categorias, de ruas sem ocorrências e de situações ambíguas. Anote a avaliação humana antes de executar o modelo. Compare sugestões com as anotações e registre erros por categoria. Verifique se falhas do serviço são identificadas e se o reprocessamento preserva o vínculo com a foto.

## Implementar revisão e consulta

Use uma foto com sugestão incorreta. Corrija a categoria na revisão e confira que apenas a categoria validada entra na contagem. Verifique também fotos pendentes, rejeitadas e com duas categorias.

## Revisar uma alteração

Leia o caso de uso e o diff. Confira os limites entre módulos, exercite um cenário de sucesso e um de falha e descreva como reproduzir o resultado. Registre limitações conhecidas para o ensaio da demonstração.
