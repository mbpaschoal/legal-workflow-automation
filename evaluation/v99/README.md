# OCR v9.9 · Valores, datas e orações

[English](#english) · [Protocolo](PROTOCOL.md) · [Resultados por lote e página](results.json) · [Candidato rejeitado](development.json) · [Créditos](../../CREDITS.md)

A versão recuperou os casos monetários e as datas da auditoria v9.8. Na nova avaliação independente, a precisão desses campos ficou igual à da versão anterior. O WebKit recuperou uma oração completa. Confira cada campo na página original, inclusive quando as transcrições concordam.

## Auditoria final

O QA preparou seis lotes de 24 PDFs de uma página, com imagens sintéticas. A–D participaram do desenvolvimento. E e F ficaram reservados até o congelamento do OCR. São textos, datas e valores inéditos nas mesmas famílias de formulários e distorções. As métricas comparam a segunda leitura com o gabarito. As duas versões usaram os mesmos arquivos e mantiveram a primeira transcrição. A execução de cada navegador não aumenta o número de documentos independentes.

| E + F · v9.8 → v9.9 | Chromium | WebKit |
|---|---:|---:|
| Quantias exatas / Exact amounts | 29 → 29/36 | 31 → 31/36 |
| Datas exatas / Exact dates | 44 → 44/48 | 44 → 44/48 |
| Presença ou ausência de “não” / Negation marker | 47 → 47/48 | 47 → 47/48 |
| Oração completa / Complete clause | 33 → 33/48 | 32 → 33/48 |
| Quantias válidas incorretas / Wrong valid amounts | 0 → 0/36 | 0 → 0/36 |
| Falsos positivos nos controles / False positives on controls | 0 → 0/12 | 0 → 0/12 |

Os erros de quantia foram omissões ou formatos inválidos. As datas falharam em E22, F02, F05 e F24. Em F02 o Chromium repetiu a mesma data incorreta nas duas leituras. Em E13, “não” virou “nãc”. Uma comparação da linha inteira agora sinaliza a possível mudança de sentido. A avaliação desses avisos usa casos já vistos. Os resultados não estimam o desempenho em petições reais.

## Regressões e segurança

- **Auditoria v9.8** · Nos 36 PDFs, os acertos passaram de 24 para 28/28 valores no Chromium e de 25 para 28/28 no WebKit. Ambos passaram de 34 para 36/36 datas. A oração completa passou de 30 para 32/36 no Chromium e de 29 para 32/36 no WebKit. As duas frases perdidas nos casos 11 e 30 foram recuperadas. No 34, a primeira leitura manteve R$ 7.536,43 e a segunda mostrou R$ 7.586,43, com alerta de divergência.
- **444 páginas de desenvolvimento** · 348 anteriores e 96 de A–D. Permanecem erros. Em B22 a primeira quantia estava correta e a segunda trocou um dígito. Em C06 a segunda leitura transformou uma vírgula de um controle inválido em ponto. Cada navegador teve um valor válido errado e um falso positivo nos controles, já presentes na v9.8. Não use a segunda leitura como confirmação automática.
- **Seleção** · A [imagem de comparação](../../ui/alternate.ts) usa contraste e escala conforme a sombra e a legibilidade. O [worker](../../ui/ocr.worker.ts) mantém uma única tentativa adicional. As [verificações](../../ui/ocrChecks.ts) rejeitam mudanças incompatíveis de sinal, valor, negação ou data. A divergência monetária sob sombra exige alerta visível. RS ou R5 sob rótulo financeiro gera aviso para revisão e permanece literal.
- **Critério** · O [avaliador](report.py) compara valores em centavos, uma data exata e a ocorrência de “não”. A oração deve aparecer em uma única linha normalizada por caixa, espaços e pontuação final. A linha de comando falha em perdas individuais de campos ou orações e novos valores válidos errados, mesmo se o saldo total melhorar. Cada navegador processou 492 páginas. Tempos concorrentes não foram tratados como medição de desempenho.

## English

The previous audit now has 28/28 exact amounts and 36/36 dates in both browsers. WebKit recovered both previously lost clauses. The new 48-page synthetic holdout showed no gain in exact amounts or dates. WebKit recovered one full clause. The table above reports second-pass outcomes against fixed references. The two browsers used the same files. The samples share template families and do not measure real-world accuracy.

The first reading remains available. A second reading can be wrong even when the first is correct. Earlier development sets still contain one wrong valid amount and one false positive per browser. Check the source image before using any amount, date or legal statement. Display warnings added after reviewing E/F are regression checks, with no independent effectiveness estimate.

## Reprodução / Reproduction

Use builds of 3fa4c59 and this revision served on loopback, with the project's Python evaluation dependencies, Playwright, Chromium and WebKit. Run from the repository root. The example creates fresh synthetic files. The command returns a nonzero status for a regression. Use the ports of the actual local servers.

```sh
set -eu
w=$(mktemp -d)
for sample in e f; do
  python3 evaluation/v99/sample99.py "$sample" "$w/$sample"
  for browser in chromium webkit; do
    for port in 19002 19011; do
      node evaluation/v94/read.cjs "$w/$sample" "$port" blind "$browser" > "$w/$sample-$browser-$port.jsonl"
    done
    python3 evaluation/v99/report.py "$w/$sample/gold.json" "$w/$sample-$browser-19002.jsonl" "$w/$sample-$browser-19011.jsonl"
  done
done
python3 evaluation/v98/audit98.py "$w/audit"
node evaluation/v99/review.cjs http://127.0.0.1:19011/ "$w/audit"
python3 -m unittest discover -s evaluation/v99
```
