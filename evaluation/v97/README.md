# OCR de valores e datas · v9.7

[English](#english) · [Protocolo](PROTOCOL.md) · [Resultados por lote](results.json) · [Gerador](holdout97.py) · [Código](../../ui/ocrChecks.ts) · [Créditos](../../CREDITS.md)

No lote **reserve da v9.6**, a nova leitura recuperou os valores 04, 18 e 23 e as datas 26 e 27. Também recuperou a data 15 que só falhava no WebKit. O lote passou a 28/28 quantias e 36/36 datas em cada navegador. Esses exemplos orientaram o desenvolvimento.

## Validação independente

QA gerou outros 36 PDFs de uma página com texto rasterizado. Os documentos são sintéticos, com novas frases, datas e quantias e modelos de página reutilizados. Cada navegador processou os mesmos arquivos. Os totais comparam a leitura exibida para conferência na v9.6 e na v9.7, sem escolher uma transcrição pelo gabarito.

| Amostra inédita / New sample | Chromium | WebKit |
|---|---|---|
| Separadores danificados / Damaged separators | 11 → 12/12 | 11 → 12/12 |
| Valores sob sombra / Shadow amounts | 12 → 15/16 | 13 → 15/16 |
| Total de quantias / Amounts | 23 → 27/28 | 24 → 27/28 |
| Datas / Dates | 35 → 35/36 | 35 → 35/36 |
| Falsos positivos / False positives | 0 → 0/8 | 0 → 0/8 |
| Negação / Negation | 36 → 36/36 | 35 → 35/36 |

O valor 23 ainda contém pontuação inválida e a data 15 continua malformada. Os controles incluem quatro quantias impressas com duas vírgulas e quatro páginas sem valor. Não houve quantia válida incorreta nem linha não vazia repetida literalmente na saída final. A data melhorou nos casos conhecidos e permaneceu estável na reserva. Confira a imagem antes de usar qualquer campo.

## Como funciona

O modelo continua no navegador. A primeira transcrição permanece intacta. Em páginas com pelo menos 1600 pixels em cada eixo, leituras curtas (até 1600 caracteres) e indícios de um campo faltante, o mesmo worker pode tentar uma vez mais a página inteira a 70% da dimensão original. Sem marcador de moeda e com data reconhecida, ele reforça o contraste local. O teste de desenvolvimento variou escala e ganho. Ler a página inteira evita a junção de recortes.

A tentativa precisa apresentar uma data de calendário válida e uma quantia reconhecível. Entre os motivos de rejeição estão conflito com campos válidos, alteração dos dígitos de agrupamentos reconhecidos, linha repetida, mudança na contagem de negações ou perda de mais de um quarto dos caracteres. A comparação mostra uma transcrição integral. Nenhuma regra preenche dígitos ou corrige o texto à mão. O filtro pode deixar passar erros de conteúdo, inclusive quando as duas leituras concordam.

A tentativa adicional consome processamento. O percentil 95 observado na nova amostra passou de 907 para 1409 ms no Chromium e de 902 para 2019 ms no WebKit. A concorrência variou entre execuções, portanto esses tempos não isolam o custo do filtro. O limite global de 30 segundos continua valendo. Se ele expirar depois do primeiro resultado, esse texto continua disponível.

## English

All six development pages now show the target amounts and dates in both engines. On a separate synthetic sample, the displayed comparison reached 27/28 exact amounts and 35/36 dates in each engine. The new sample showed gains for amounts only. Page 23 still had an invalid amount and page 15 a malformed date. These results do not estimate performance on real filings.

For short readings with missing fields, one additional local full-page attempt can supply the comparison text. It must preserve recognized fields and pass consistency checks. The original reading stays visible. No text fragments are stitched together. Extra processing may increase latency. Always verify against the source.

## Reprodução / Reproduction

Use Python 3.12, the [evaluation environment](../v94/README.md) and loopback builds at 81861b9 and v9.7. Use the current runner from the repository root.

```sh
w=$(mktemp -d)
python3 evaluation/v97/holdout97.py "$w/fresh"
for engine in chromium webkit; do
  for port in 18971 18974; do
    node evaluation/v94/read.cjs "$w/fresh" "$port" stress "$engine" > "$w/$engine-$port.jsonl"
  done
  python3 evaluation/v96/compare.py "$w/fresh/gold.json" "$w/$engine-18971.jsonl" "$w/$engine-18974.jsonl"
done
```

The evaluator requires identical first readings, one exact signed BRL amount in cents and one exact DD/MM/YYYY date. Controls expect no valid amount. Negation checks the word “não”, not legal meaning. The fresh set is the independent sample. Other keys identify the [v9.6 regression sets](../v96/README.md), using retained v9.6 baseline observations. Timings include browser overhead.
