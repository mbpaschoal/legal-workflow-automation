# LegalFlow AI v6.7 · Duas leituras da mesma imagem

[Abrir o aplicativo](https://mbpaschoal.github.io/legal-workflow-automation/) · [PDF sintético inclinado](inclinada.pdf) · [Desktop](../../docs/ocr67-desktop.png) · [Celular](../../docs/ocr67-mobile.png)

Importe o PDF do link e selecione **Conferir com OCR → Ler imagem com OCR**. A primeira leitura usa o contraste anterior. A segunda tenta reduzir marcas coloridas, compensar desfoque leve com um contraste mais suave e alinhar linhas inclinadas. A imagem exibida continua intacta. O alerta aparece quando as transcrições diferem, inclusive em espaços ou maiúsculas. Se coincidirem, o aplicativo mostra uma vez o texto e avisa que ainda pode haver erros. Verifique o documento antes de agir.

No exemplo 10 de baixa resolução do lote conhecido, a segunda leitura recuperou 04/08/2026 e R$ 2.468,57. No exemplo 06, mudou uma data correta de 26/05/2026 para 25/05/2026. Por isso a pessoa compara as duas leituras com a página. A aprovação continua bloqueada. A transcrição não entra na fila, análise, exportação ou automação de pasta. Fechar descarta os resultados. Use apenas arquivos fictícios.

## Como interpretar os resultados

[Protocolo](PROTOCOL.md) e [código fixado antes do lote reservado](https://github.com/mbpaschoal/legal-workflow-automation/commit/6695f38). Cada lote tem 12 originais sintéticos, 9 negativos e 3 afirmativos. Cada original é reproduzido em 6 condições. A linha *degraded* soma 60 variantes, com 45 negativas e 15 afirmativas. As colunas mostram acertos da primeira → segunda leitura. O acerto conjunto exige frase, linha de data e linha de valor corretas no mesmo PDF. Os sinais + e − contam páginas recuperadas e perdidas pela segunda leitura. ≠ conta alertas por diferença no texto inteiro em NFC.

A [pontuação da v6.6](../ocr66/score.py) exige uma ocorrência exata da linha esperada, inclusive acentos, símbolo de moeda e rótulos, ignorando caixa e normalizando espaços na linha. Um alerta pode decorrer do título. Acertar uma frase completa não mede compreensão jurídica. Uma saída vazia conta como falha.

## Desenvolvimento · Known set

[Transcrições](known.json) · [Gabarito](../ocr66/gold.json). As 72 primeiras leituras coincidiram com as arquivadas na v6.6. O exemplo disponível acima é a variante 01 inclinada. O ajuste da nitidez usou este lote.

| Condição / Condition | Neg. | Afirm. / Pos. | Data / Date | Valor / Amount | Conjunto / Joint | + | − | ≠ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| clean | 9 → 9 | 3 → 3 | 12 → 12 | 12 → 12 | 12 → 12 | 0 | 0 | 0 |
| low | 3 → 7 | 1 → 3 | 10 → 11 | 10 → 12 | 2 → 9 | 8 | 1 | 11 |
| shadow | 9 → 9 | 3 → 3 | 12 → 12 | 12 → 12 | 12 → 12 | 0 | 0 | 0 |
| skew | 7 → 9 | 2 → 3 | 10 → 12 | 10 → 12 | 7 → 12 | 5 | 0 | 8 |
| stamp | 6 → 6 | 3 → 3 | 9 → 9 | 6 → 9 | 0 → 3 | 3 | 0 | 12 |
| mixed | 1 → 5 | 0 → 3 | 3 → 9 | 3 → 7 | 0 → 3 | 3 | 0 | 12 |
| degraded | 26 → 36 | 9 → 15 | 44 → 53 | 41 → 52 | 21 → 39 | 19 | 1 | 43 |

## Validação reservada · Held-out set

[Transcrições](blind.json) · [Gabarito](gold.json) · [Hashes](manifest.json). O QA preparou outros 12 textos com três pares de frases de polaridade oposta. Inclinações de ±5° e ±8°, três fontes, três cores de carimbo e dois perfis de resolução e desfoque. A combinação de fatores por documento limita conclusões causais. Este lote foi aberto depois de fixar os filtros.

| Condição / Condition | Neg. | Afirm. / Pos. | Data / Date | Valor / Amount | Conjunto / Joint | + | − | ≠ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| clean | 9 → 9 | 3 → 3 | 12 → 12 | 12 → 12 | 12 → 12 | 0 | 0 | 0 |
| low | 3 → 4 | 1 → 1 | 9 → 10 | 4 → 4 | 3 → 3 | 0 | 0 | 6 |
| shadow | 9 → 9 | 3 → 3 | 12 → 12 | 12 → 12 | 12 → 12 | 0 | 0 | 0 |
| skew | 2 → 9 | 0 → 3 | 7 → 12 | 6 → 12 | 1 → 12 | 11 | 0 | 12 |
| stamp | 6 → 6 | 2 → 2 | 9 → 9 | 8 → 9 | 1 → 2 | 1 | 0 | 12 |
| mixed | 1 → 3 | 0 → 1 | 2 → 7 | 0 → 3 | 0 → 0 | 0 | 0 | 12 |
| degraded | 21 → 31 | 6 → 10 | 39 → 50 | 30 → 40 | 17 → 29 | 12 | 0 | 42 |

No lote reservado, a leitura alternativa preservou os três campos em 29/60 páginas degradadas, contra 17/60 na primeira. Onze dos doze ganhos vieram da correção de inclinação. A baixa resolução continuou com 3/12 e os defeitos combinados com 0/12. Em três casos as leituras falharam sem divergência. As duas leituras acertaram os 12 controles limpos. Nenhuma dessas medições autoriza aprovação automática.

On the reserved degraded set, joint matches rose from 17/60 to 29/60. Eleven of twelve gains occurred on tilted pages. Three pages failed the joint check without a difference alert. Neither pass achieved a joint match on any of the twelve mixed cases.

## Limites e implementação

O [worker](../../ui/ocr.worker.ts) executa as leituras em sequência no navegador, com prazo compartilhado de 30 segundos e limite de 64 mil unidades UTF-16 por leitura. A [cópia alternativa](../../ui/alternate.ts) mede bordas e aplica contraste local. Para estimar uma pequena inclinação, procura o ângulo que concentra mais pontos escuros nas mesmas linhas. Até 40 mil pontos e 5 milhões de pixels. A busca pode seguir um traço ou carimbo. O filtro pode apagar texto colorido e não recupera letras cobertas. Esta é uma segunda leitura da página inteira. Se falhar após a primeira, a interface preserva a primeira e indica a falha. Não houve mudança de dependências. [Créditos](../../CREDITS.md).

## Reproduction

Import the [synthetic sample](inclinada.pdf) and select **Check with OCR → Read image with OCR**. The original stays visible. A local worker compares two readings. The app does not pick a winner or approve the case. Check the original even if both agree. Filtering can erase colored text.

Each table reports first → second exact counts for negative statements, positive statements, date lines, amount lines and all three lines together. Columns + and − count newly correct and newly incorrect pages. ≠ counts full-text differences. The last row pools five degraded copies of the same 12 texts. These paired synthetic measurements do not estimate real-world accuracy.

Run from this folder with the [v6.6 evaluation tools](../../CREDITS.md) and a production build with synthetic API data. Keep frozen outputs unchanged. Browser versions and PDF rasterization can affect results.

```sh
python3 -m unittest test_compare.py
python3 compare.py known.json blind.json
python3 report.py known.json blind.json
# In a separate terminal
# python3 -m http.server 18167 --bind 127.0.0.1 --directory ../../ui/dist
work=$(mktemp -d)
python3 ../ocr66/generate.py "$work/known"
python3 generate.py "$work/blind"
node run.cjs "$work/known" "$work/run1.json" known
node run.cjs "$work/blind" "$work/run2.json" blind
python3 compare.py "$work/run1.json" "$work/run2.json"
node edge.cjs
```

A medição arquivada usa `index-B7NcExT4.js`. O ajuste de foco do teclado gerou `index-D76PHfXE.js`, mantendo `ocr-BDXbmP8I.js`. A repetição no pacote final reproduziu as duas transcrições, os estados e os ângulos nos 144 PDFs. O teste de acessibilidade usa respostas simuladas para conferir Tab e End nos dois textos de 64 mil caracteres. A medição da tabela usa OCR real.

The keyboard accessibility update preserved the OCR worker and all results on 144 PDFs. Simulated long transcripts were used only for the keyboard and edge tests.
