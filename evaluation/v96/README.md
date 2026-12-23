# OCR sob sombra e dano em separadores · v9.6

[English](#english) · [Protocolo](PROTOCOL.md) · [Piloto](pilot.json) · [Resultados](results.json) · [Código](../../ui/alternate.ts) · [Créditos](../../CREDITS.md)

No caso 04 de sombras da v9.4, a segunda leitura passou a mostrar **29/03/2024** com **R$ 61.380,17** nos dois navegadores. No lote de sombras amplas da v9.5, o OCR recuperou os símbolos monetários nos casos 22 e 24. Os números já estavam legíveis, mas o motor havia escrito RS ou R5 na segunda leitura. As 28 quantias com ponto danificado passaram de zero para 28 acertos. Esses casos orientaram o ajuste.

A segunda leitura usa o raster inteiro. Se o primeiro texto sugere agrupamento com duas vírgulas, o filtro procura prolongamentos fracos sob marcas escuras, verifica a largura e a presença de traços acima e abaixo e reduz a imagem para 60%. Em sombras amplas, usa 75% quando há indício de data compacta e 48% quando reconhece um padrão de data e um marcador monetário. As regras de escala só se aplicam a imagens com pelo menos 1600 pixels em cada eixo. Nenhuma rotina troca caracteres no texto. As duas leituras podem errar juntas. Confira a página original.

## Medições

Os 132 PDFs anteriores são testes de regressão. Outros 72 foram preparados em duas etapas por QA. Cada uma inclui 12 pontos danificados, 16 sombras, quatro quantias já impressas com duas vírgulas e quatro páginas sem valor. O primeiro lote de 36 passou a ser regressão porque revelou a perda de duas datas. Restringir a redução recuperou ambas e manteve 22/28 valores em cada navegador, contra 11/28 no Chromium e 12/28 no WebKit da v9.5. As datas ficaram em 34/36 em ambas as versões.

| Reserva final / Final sample · v9.5 → v9.6 | Chromium | WebKit |
|---|---|---|
| Separadores / Damaged separators | 0 → 11/12 | 0 → 11/12 |
| Sombras / Shadow amounts | 14 → 14/16 | 14 → 14/16 |
| Total de valores / All amounts | 14 → 25/28 | 14 → 25/28 |
| Datas / Dates | 34 → 34/36 | 33 → 33/36 |
| Falsos positivos / False positives | 0 → 0/8 | 0 → 0/8 |

Nos dois navegadores, as quantias 04, 18 e 23 ficaram ausentes ou inválidas. Nenhuma quantia válida incorreta apareceu. As datas 26 e 27 falharam nos dois motores, e a 15 também no WebKit. A melhora independente se concentrou nos separadores.

A comparação usa os mesmos PDFs e o mesmo campo da segunda transcrição em cada versão. Valor correto exige uma única quantia BRL com sinal e centavos exatos. Data correta exige uma única ocorrência literal no formato DD/MM/AAAA esperado. Um valor válido em fonte inválida ou vazia conta como falso positivo. Cada navegador repete o mesmo material. Os exemplos são inéditos, mas compartilham geradores. Nenhum resultado estima precisão em autos reais. Os tempos dos testes concorrentes não são comparáveis.

## English

Both engines recovered the two previously missing currency markers, all 28 damaged amounts and the date 29 March 2024 on the development pages. The first 36-page pilot exposed two lost dates, both recovered by limiting downsampling. Only the second 36-page sample remained independent. The table compares v9.5 and v9.6 second readings on these new synthetic examples. Always verify the original page. A valid-looking transcription can still be wrong.

## Reprodução / Reproduction

Use the [v9.4 environment](../v94/README.md) and serve clean builds of 740f303 and this revision on loopback ports 18963 and 18965. Use the current runner for both. Run from the repository root.

```sh
w=$(mktemp -d)
for batch in holdout reserve; do
  python3 evaluation/v96/$batch.py "$w/$batch"
  for engine in chromium webkit; do
    for port in 18963 18965; do
      node evaluation/v94/read.cjs "$w/$batch" "$port" stress "$engine" > "$w/$batch-$engine-$port.jsonl"
    done
    python3 evaluation/v96/compare.py "$w/$batch/gold.json" "$w/$batch-$engine-18963.jsonl" "$w/$batch-$engine-18965.jsonl"
  done
done
```

Result keys map to v9.4 shadows (old), v9.5 shadows (new), broad shadows (broad), damaged separators (sep), receipts (receipts), holdout (qa) and the final sample (reserve). Use stress for 36 pages and blind for 24. Baseline observations for earlier batches were retained from v9.5, including the scale-on measurements. The evaluator checks the first reading for exact equality.
