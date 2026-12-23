# Revisão de PDFs bancários mistos · v9.3

[English](#english) · [Resultados agregados](results.json) · [Créditos](../../CREDITS.md)

Uma página digitalizada pode ter um rodapé selecionável. Antes, o leitor encontrava a numeração e deixava de oferecer OCR. Agora a interface também oferece leitura de imagem quando encontra apenas rótulos como “Página 26 de 26” ou “fls. 7”. A aprovação na tela fica bloqueada. Abra a página, compare as duas leituras com a imagem e encaminhe para revisão. Uma fração isolada pode gerar um alerta conservador. Cabeçalhos arbitrários não estão cobertos.

O OCR é opcional e temporário. Não preenche automaticamente o mapa, a classificação ou os valores da fila. O serviço de triagem, a automação de pastas, o formato de exportação e as decisões anteriores permanecem inalterados.

## Teste sintético no navegador

14 casos fictícios escritos para o teste, em quatro versões cada. São 56 PDFs, não 56 processos. Nenhuma nova peça real entrou nesta rodada. A busca não identificou um conjunto de iniciais bancárias individuais com origem processual, anonimização e condições de uso verificadas. A [avaliação editorial anterior](../v92/README.md) é separada.

| Etapa | Tipo da inicial nativa | Pedido e página nativos | OCR oferecido com rodapé |
|---|---:|---:|---:|
| v9.2 publicada, seis casos | 3/6 | 6/6 | 0/6 |
| Primeiro ajuste, mesmos casos | 6/6 | 6/6 | 6/6 |
| Primeira passagem em holdout | 4/4 | 4/4 | 4/4 |
| Primeira passagem em reserve | 2/4 | 4/4 | 4/4 |
| Reteste após ampliar as expressões | 14/14 | 14/14 | 14/14 |

Os lotes reservados foram escritos separadamente, com classes sugeridas e combinações novas. Compartilham um gerador e não medem generalização para processos reais. O segundo lote revelou duas abstenções, em uma ação de resolução do mútuo e em uma revisional com o verbo apresentar. O teste inicial de falha do modelo esperava a página 1 fixa. Corrigimos o controle para usar a página indicada no gabarito e repetimos os dois lotes com a compilação congelada.

## OCR da última página

Cada arquivo tem de 1 a 28 páginas. A versão nativa usa texto em todo o documento. As demais usam imagem na última página. A versão degradada combina baixa resolução, inclinação de 2,1°, sombra e carimbo na margem. A versão com rodapé acrescenta numeração selecionável à imagem limpa. Contamos acertos literais de cada campo e a distância de edição dividida pelo total de caracteres de referência, após normalizar Unicode e espaços. O teste de negação exige o verbo “reconhece” e a presença ou ausência esperada de “não” na página controlada. Não equivale à interpretação jurídica.

| Imagens | Datas | Valores com R$ | Negação | Pedido | Erro por caractere |
|---|---:|---:|---:|---:|---:|
| Limpas, ambas as leituras | 14/14 | 14/14 | 14/14 | 14/14 | 0% |
| Rodapé, ambas as leituras | 14/14 | 14/14 | 14/14 | 14/14 | 0% |
| Degradadas, primeira leitura | 11/14 | 12/14 | 14/14 | 12/14 | 0,712% |
| Degradadas, segunda leitura | 14/14 | 13/14 | 14/14 | 13/14 | 0,980% |

A segunda leitura das imagens degradadas melhorou os campos críticos e piorou a fidelidade do texto completo. A frase inteira de reconhecimento do débito coincidiu em 1/14 nessa leitura e em 14/14 na primeira. No JSON, `polarity` mede a frase literal e `negation` mede o teste restrito de negação. Em cada versão com imagem, 13/14 aberturas continuaram legíveis como texto nativo. A inicial de uma só página exigiu leitura manual. O mapa não incorporou os pedidos lidos por OCR.

A cada leitura, o teste confere a página física aberta, fecha o diálogo, verifica o bloqueio da aprovação e compara o armazenamento do navegador. Também verifica página vazia e indisponibilidade do modelo. O teste restringe requisições roteadas pelo Playwright a GET local sem consulta e bloqueia o envio do PDF. A amostra inclui somente iniciais e não estima falsos positivos em outras classes.

## Reprodução

Use a interface compilada, servida em loopback com os recursos de OCR e o snapshot de demonstração. Use Node 24, Chromium do Playwright e as ferramentas Python de avaliação de OCR já listadas nos créditos. Execute da raiz do repositório. Cada execução requer pasta de destino nova.

```sh
node --test evaluation/v93/scan.test.mjs
work=$(mktemp -d)
for suite in gold holdout reserve
do
  python3 evaluation/v93/generate.py "$work/$suite" "$suite" || exit 1
  node evaluation/v93/run.cjs "$work/$suite" 18932 "$suite" > "$work/$suite.json" || exit 1
done
python3 evaluation/v93/score.py "$work"/*.json
```

## English

The interface now offers manual OCR for scans whose only selectable text is a page label. It blocks approval and keeps the transcript separate from saved decisions. Four variants of 14 synthetic complaints tested native text, scans, skewed scans and selectable footers. The first two held-out batches yielded 4/4 and 2/4 classifications, with correct request pages and footer OCR availability in all eight. The final 14/14 rerun includes tuned examples. No new court documents were authenticated. Always verify dates, amounts and negation against the page image.
