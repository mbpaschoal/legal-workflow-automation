# OCR · v9.6

Desenvolver com os lotes v9.4 e v9.5. Manter o primeiro OCR, as duas transcrições brutas e a revisão humana. Testar localmente em Chromium e WebKit. Conferir as quantias por igualdade de centavos, datas por DD/MM/AAAA literal e comportamentos negativos por página. Separar omissões, quantias incorretas e falsos positivos em controles. Publicar também regressões.

Após congelar o candidato, comparar com 740f303 nos mesmos 36 PDFs de QA (12 separadores, 16 sombras, 4 fontes inválidas, 4 sem valor). Nenhuma escolha pelo gabarito. Se houver ajuste posterior, reclassificar a amostra como regressão e separar outra reserva.

## Candidato congelado

Objeto Git de ui/alternate.ts antes da leitura dos resultados da reserva, `1085f61910eb3957906f6da5a1e5052cae11f47a`. As primeiras tentativas foram descartadas. No WebKit a limpeza sem verificar a altura dos traços produziu seis quantias erradas em 28 e o uso de 50% em sombras perdeu uma quantia anteriormente correta. Os parâmetros finais foram escolhidos em desenvolvimento, incluindo busca de escala em quatro páginas. O controle é a v9.5 com a mesma configuração de navegador. Usar o mesmo campo da segunda leitura nos dois braços, sem selecionar o melhor texto.

## Segunda reserva

A primeira reserva revelou duas perdas de data (15 e 27). Seus resultados permanecem em pilot.json. Ela passa a ser regressão. Restringir a redução em sombras a páginas com indício de data compacta ou com data estruturada e marcador monetário. Preservar a limpeza dos separadores. Comparar novamente com 740f303 e medir uma segunda reserva de QA com as mesmas proporções, sem reajuste pelo resultado.
fa23aec593e02c100a320e4849e9ed86a1ae431c
