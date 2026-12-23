# Avaliação do OCR v9.9

Comparar com 3fa4c59. O primeiro filtro amplo perdeu cifrões e alterou data. Uma segunda tentativa degradou palavras e uma variante perdeu a negação do caso 20 na segunda reserva v9.8. Rejeitar essas variantes. Manter uma única tentativa de recuperação, sem editar dígitos no texto. No caso de sombra com troca de quantia, exigir que o usuário veja a divergência. Conferir datas, números, controles, frases completas e “não” por página nos dois motores. Evitar perdas mesmo se o saldo melhorar.

O QA preparou 48 PDFs novos em dois lotes. As saídas anteriores ficam separadas do ajuste. Usar A e B só após congelar a versão. Se um lote orientar uma nova correção, classificá-lo como desenvolvimento. Relatar qualquer perda ou erro plausível. Nenhuma medição de tempo em paralelo é representativa.

Objetos Git antes de abrir os resultados das reservas, na ordem alternate.ts, ocr.worker.ts e ocrChecks.ts

e0c2f46fad57e6ddc2669e3a7b0cbccaf8cd4b55
9755a87010df7a7cdab5d0c5ceb40a5608dd14d1
cd45b9f907a092a08ee75a058c9a5bc973fca165

A virou lote de ajuste. A primeira comparação em A ainda falhava com datas compactadas e cifrões. Outro perfil prejudicou uma quantia sem milhar em holdout/01. Limitamos esse tratamento a datas compactas ou marcas de moeda com agrupamento de milhar em sombra intensa. Se o cifrão continuar ilegível sob rótulo financeiro, mostrar aviso e preservar o literal. A e B usam os modelos originais com novos textos. C e D foram gerados por QA sem consultar as saídas. A rodada exploratória de B não entra no relatório. B, C e D são executados integralmente após este congelamento, sem consultar resultados prévios de B.

d3e42ac595b87379e1459e7e958016f6e0979662
9755a87010df7a7cdab5d0c5ceb40a5608dd14d1
89fe6d66ff0913c1e7c48ea22416c74bfeed5f02

O teste de C revelou perda da oração 21 nos dois motores, apesar do ganho em outra página do Chromium. B mostrou um valor divergente abaixo de uma borda vertical que impedia o alerta específico. B–D passam ao desenvolvimento, com os resultados da rodada anterior em development.json. Restringir o perfil de alta resolução a páginas com sinais de fragmentação do texto. Sinalizar rótulos financeiros seguidos de RS e linhas de tabela. Exigir alerta para divergência de data na recuperação sob sombra. Reservar E e F novos para avaliação independente, sem escolha posterior de exemplos.

7cabee06583becb1ff041c8d8d4a8e094e5c9a6a
9755a87010df7a7cdab5d0c5ceb40a5608dd14d1
fb5da0eb19addee352dcdc65d8cbe629d8bb9045

Após E/F, a revisão independente forneceu duas contraprovas alheias a esses lotes. Preservar também "nao" sem acento e exigir o alerta entre os seis exibidos. A regressão unitária da escala anterior também indicou que um valor na mesma linha da data perdeu resolução. Reservar a escala menor a quantias agrupadas isoladas na linha. Não ajustar regras aos resultados de E/F. Reexecutar o pacote final e comparar os resultados de E/F com o congelamento anterior. A repetição não cria amostra nova.

3f138b45a7b98ab3cc5bd0daf62e6b670a08890c
9755a87010df7a7cdab5d0c5ceb40a5608dd14d1
41ffd89b712d110158f988e12318cdf8c47244bb

Os alertas de apresentação para rótulos de data danificados e uma letra final ambígua em “não” foram adicionados depois de ver E/F. Foram testados como regressões. Nenhum deles seleciona leituras. O pacote do worker é idêntico byte a byte antes e depois da mudança de apresentação. Não usar esses exemplos para estimar a eficácia dos alertas em dados novos.
