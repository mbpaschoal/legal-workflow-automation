# Protocolo · v9.5

Ajuste apenas nos casos de desenvolvimento da v9.4. O erro alvo é uma quantia válida incorreta na página 04 do lote shadows, sob WebKit. Preservar o primeiro OCR. Corrigir a segunda leitura por processamento de imagem sem inferir dígitos. Manter o orçamento, o descarte, a aprovação bloqueada e o alerta de divergência.

Congelar o candidato antes de executar as duas reservas novas preparadas por QA. Testar Chromium e WebKit separadamente com os mesmos arquivos, sem escolher o navegador ou a leitura mais favorável pelo gabarito.

1. Comparar a v9.4 com o candidato no conjunto de sombras fortes. Contar os acertos por página e os campos ausentes, errados e extras. Informar regressões nas páginas conhecidas e inéditas.
2. Comparar o candidato com um controle idêntico que desliga somente a escala de 60%. Registrar a dimensão efetiva da segunda imagem para verificar o acionamento. Separar páginas com valor válido degradado, páginas sem quantia e casos em que a fonte já traz vírgulas repetidas. Nestes últimos, um número aparentemente válido na leitura deve ser registrado como risco, mesmo quando o sistema exige revisão.
3. Critérios de adoção da correção de sombras incluem recuperar o valor alvo, preservar a primeira transcrição e evitar novas quantias incorretas. A escala deve ser avaliada pelos pares que efetivamente a acionam. Ausência de ganho ou de acionamento não demonstra eficácia. Documentar perdas e benefícios, sem substituir texto, escolher números pelo gabarito ou promover uma regra com prejuízo líquido. As reservas usadas para novos ajustes passam a ser testes de regressão.

## Segunda rodada

A primeira regra de iluminação recuperou o caso alvo mas perdeu duas quantias, uma no lote prévio e outra no lote novo. Congelar o segundo candidato com critério de sombra ampla acima de 30% e ganho relativo limitado a 5. Os dois lotes já observados passam a ser regressão. Medir em outro lote inédito de 24 páginas com sombras amplas. Como a redução não recuperou os pontos com traço adicionado ao raster, medir ainda outro lote de 24 recibos com degradação de digitalização sem traço artificial. Preservar integralmente os resultados da primeira rodada. Não trocar pontuação no texto.
