# OCR monetário · v9.5

[English](#english) · [Protocolo](PROTOCOL.md) · [Resultados por navegador](results.json) · [Regra](../../ui/alternate.ts) · [Créditos](../../CREDITS.md)

No PDF 04 de sombras da v9.4, o WebKit passou de R$ 613580,17 para **R$ 61.380,17** na segunda leitura, em acordo com a primeira. A data ainda saiu incorreta. Confira os campos na imagem antes de decidir.

Quando mais de 30% dos pixels têm intensidade de 80 a 144 e mais de 5% ultrapassam 235, a segunda leitura ajusta o contraste pela média local. O ganho é 720 / max(144, média). A primeira transcrição fica intacta. Nenhum dígito ou sinal é substituído no texto.

| Segunda leitura de quantias válidas | Chromium | WebKit |
|---|---|---|
| Sombras v9.4, antes → depois | 20 → 20/20 | 19 → 20/20 |
| Sombras usadas no ajuste | 19 → 19/20 | 19 → 19/20 |
| Sombras amplas inéditas | 18 → 18/20 | 18 → 18/20 |
| Ponto danificado, escala fixa → condicional | 0 → 0/28 | 0 → 0/28 |
| Recibos JPEG, escala fixa → condicional | 20 → 20/20 | 20 → 20/20 |

O primeiro candidato (12%, ganho 600 / max(120, média)) perdeu os casos 16 do lote antigo e 03 do primeiro lote novo. Ambos viraram regressão. O candidato final recuperou os dois. Nas sombras independentes, houve duas omissões por navegador, sem ganho geral. Os lotes novos somam 108 PDFs sintéticos de uma página, repetidos nos dois navegadores. A independência é de exemplos, com modelos de página reutilizados.

Na comparação de escala, o controle mantém 100%. A regra existente reduziu de 1880 × 2659 para 1128 × 1595 em 32/36 páginas com separadores ou controles e 3/24 recibos por navegador. Dos 35 acionamentos, 29 tinham quantia válida. Nenhum acerto mudou. O traço artificial sobre o ponto impediu recuperar as 28 quantias. Em seis originais com vírgulas repetidas e seis controles vazios não apareceu quantia válida. Mantivemos o escopo da regra da [v9.4](../v94/README.md). A amostra não demonstra benefício da redução.

## English

The second WebKit reading now matches the original BRL 61,380.17 on the known shadow case. The date still failed. Only the second image receives adaptive local contrast. Always check the source page.

The first two rows above are regression sets. A rejected candidate lost one amount in each. Both engines kept 18/20 on previously unseen broad shadows, with two omissions. The last two rows compare full size with conditional 60% scaling on the same final build. Scaling triggered on 35/60 pages per engine, including 29 valid amounts. Neither arm recovered any of the 28 scratched separators. Both recovered 20/20 JPEG receipts and produced no valid amounts on twelve negative controls. This is a targeted fix with no general improvement demonstrated. The 108 new synthetic pages share templates and were reused across engines.

## Reprodução / Reproduction

Use Python 3.12 with Pillow, ReportLab and pypdfium2, Node, Playwright and the [v9.4 setup](../v94/README.md). Use a fresh temporary directory and a synthetic cases snapshot. Serve only on loopback. Never deploy instrumented builds.

```sh
w=$(mktemp -d)
python3 evaluation/v95/fixtures.py "$w/data"
python3 evaluation/v95/broad.py "$w/broad"
python3 evaluation/v95/receipts.py "$w/receipts"
python3 evaluation/v95/instrument.py "$w/build" ui/node_modules ui/dist/api/cases.json
# In separate terminals with the same w
python3 -m http.server 18955 --bind 127.0.0.1 --directory "$w/build/off/dist"
python3 -m http.server 18956 --bind 127.0.0.1 --directory "$w/build/on/dist"
# From repository root
node evaluation/v94/read.cjs "$w/data/separators" 18955 separators webkit > "$w/off.jsonl"
node evaluation/v94/read.cjs "$w/data/separators" 18956 separators webkit > "$w/on.jsonl"
python3 evaluation/v95/pairs.py "$w/data/separators/gold.json" "$w/off.jsonl" "$w/on.jsonl" scale
```

Repeat with chromium and with "$w/receipts" and suite receipts. For shadows use suite blind, ordinary builds at 8567817 and v9.5, and mode shadow. In results.json, old and new denote the previous and first new shadow batches. Keys without final refer to the rejected gain. Only scale and receipts compare scaling off/on.
