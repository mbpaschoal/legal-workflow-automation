# v10.5 · Conferência de códigos no OCR

[English](#english) · [Resultados por navegador](results.json) · [Medição](score.py) · [Créditos](../../CREDITS.md)

**98 PDFs sintéticos por navegador e versão.** A primeira leitura ficou intacta. Em um recorte da [auditoria anterior](../v104/README.md), as ampliações devolveram `009/32` e `0097/32`. A opção **Sem ampliação** recuperou `009732`. Compare cada opção com a imagem antes de usar o código. Nenhuma delas é selecionada ou aprovada automaticamente.

| Códigos / Codes | Primeira / First | Opção exata antes / Before | Opção exata agora / After |
|---|---:|---:|---:|
| v10.4 · regressão / regression | 8/12 | 11/12 | 12/12 |
| A · desenvolvimento / development | 6/10 | 7/10 | 10/10 |
| B · desenvolvimento / development | 6/10 | 9/10 | 10/10 |
| C · reserva / held out | 11 e 10/12 | 12/12 | 12/12 |
| D · reserva / held out | 9 e 8/12 | 12 e 11/12 | 12/12 |

Onde há dois números, a ordem é Chromium e WebKit. Cada resultado conta o campo inteiro no recorte inicial, após normalização Unicode NFC e remoção de espaços externos. A ampliação lateral é medida separadamente em `wider`. O teste exige que as três saídas anteriores permaneçam iguais nas duas versões, inclusive após ampliar as laterais.

Os lotes [A e B](fixtures.py) ajudaram a ajustar o contraste. [C](holdout.py) e [D](challenge.py) usaram desenhos e códigos novos, com gabarito definido antes da leitura e sem ajuste posterior. Nos 24 campos reservados, 12 apresentaram opções certas e erradas juntas em cada navegador. O ganho independente foi um campo no WebKit, de `6612957` para uma lista que inclui `8612957`. O Chromium manteve a cobertura. A amostra pequena e dirigida a códigos com 7 limita a generalização.

**Limites.** Nenhuma das quatro sequências com O ou I entre dígitos teve leitura exata. A concordância pode esconder erros. Os 14 campos vazios ficaram vazios. As 12 datas e os 12 valores anteriores mantiveram uma opção exata. Nenhuma inicial bancária individual real foi testada nesta avaliação.

O [worker](../../ui/ocr.worker.ts) tenta ler na resolução do recorte quando há indício de código curto, sem linha suprimida e dentro do limite combinado de um milhão de pixels. Se uma leitura desse tipo começar ou terminar em barra, aplica contraste na cópia final com limiar experimental de 172 em 255. O prazo de 30 segundos é compartilhado. A [interface](../../ui/PdfTools.tsx) mantém as leituras distintas e orienta a conferir 0/O, 1/I e 7/barra. O recorte é manual e as caixas do teste são conhecidas de antemão.

## English

The table reports whole-field matches in Chromium then WebKit, with one figure when both agree. The first result is unchanged. An exact option means at least one reading of the original crop matched after NFC and outer trimming. Widening is measured separately. The optional source-resolution pass uses contrast for edge slashes, shares the pixel and time budgets and never rewrites characters or selects a winner.

Across 98 synthetic PDFs per browser per build, the previous three outputs were preserved. A and B informed development. In the two held-out layouts C and D, first readings matched 20/24 and 18/24. An exact option was available in 24/24 for both, previously 24/24 and 23/24. In both browsers 12/24 also had a wrong option. All four mixed letter-digit controls failed. All 14 empty controls stayed blank and all 24 dates and amounts retained an exact option. Check the image even if readings agree. These selected crops emphasize the digit 7 and do not measure automatic localization or accuracy on real banking complaints.

## Reprodução / Reproduction

Serve the [baseline application](https://github.com/mbpaschoal/legal-workflow-automation/commit/c4ff6e0) and this build on separate loopback ports with the demo API files and OCR assets. Use Python 3.12, Pillow 13.0.0, ReportLab 4.4.10, Node 24, Playwright 1.62.1 with Chromium and WebKit. Make Playwright resolvable from [the browser harness](../v104/browser.cjs). From this directory, substitute your ports in baseline, candidate order.

    python3 -B -m unittest discover
    python3 -B run.py 19601 19603

The harness generates temporary synthetic PDFs only. Each batch runs separately, as local file numbers can repeat across layouts. Compare the aggregate JSON with [results.json](results.json).
