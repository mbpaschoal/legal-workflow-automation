# OCR monetário · protocolo v9.4

Ajuste em 14 imagens inclinadas da v9.3. Antes de abrir os resultados da reserva, congelar a segunda leitura com interpolação bilinear e as regras de pontuação. Comparar as mesmas páginas nas duas versões, em Chromium, mantendo modelo, renderização, contraste, primeira leitura e limites. Não escolher a melhor transcrição pelo gabarito.

Reserva independente criada pelo QA, com 20 valores BRL positivos e quatro páginas sem quantia. Cada arquivo tem uma página. Nenhuma página da reserva é usada para ajustar o filtro. Comparar acertos exatos de moeda, sinal e centavos, admitindo espaços horizontais e milhares com ou sem ponto. Valor adicional ou diferente conta como erro. Campo ausente ou malformado conta como falha. Em controles, qualquer valor BRL válido é falso positivo. Medir datas literais, presença da palavra “não” e latência do clique até a resposta. Registrar alterações por página e perfil. As amostras pequenas são descritivas.

Critérios para adoção são recuperar o caso da página 27, não perder acertos líquidos na reserva, não aumentar falsos positivos nos controles, preservar a primeira transcrição, manter as páginas limpas e o bloqueio de aprovação. Comparar WebKit como controle de portabilidade. Se houver perda, preservar a medição e não tratar a mesma reserva como inédita em novo ajuste.

## Segunda rodada

A primeira reserva tornou-se regressão após observar um erro com vírgula duplicada. Para raster de pelo menos 1.600 pixels em cada dimensão e grupo BRL malformado, comparar a segunda leitura com reamostragem a 60%. Não editar a transcrição. Congelar o novo código antes de medir shadows.py, outro conjunto de 24 páginas com 20 campos e quatro controles. Aplicar os mesmos critérios, incluindo divulgação de ganhos, perdas e páginas em que a escala alternativa foi acionada. Não somar os dois conjuntos como validação independente da versão final.

## Contraprova de inclinação

O lote de sombras sem rotação não exercitou a troca de escala na primeira leitura do Chromium. Com o motor ainda congelado, incluir exatamente um lote adicional de 24 páginas em Courier com inclinações, sombras e JPEG. Usar novos campos e manter os mesmos critérios de avaliação. Publicar o resultado integral, inclusive se o lote não disparar a redução ou não mostrar ganho. Os lotes partilham convenções de geração, portanto não estimam o desempenho de peças judiciais reais.
