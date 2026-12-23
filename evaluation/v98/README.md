# OCR e conferência da fonte · v9.8

[English](#english) · [Protocolo](PROTOCOL.md) · [Resultados por página e lote](results.json) · [Tempos](timing.json) · [Créditos](../../CREDITS.md)

No celular, **Ver original** leva à imagem da página selecionada. **Voltar à leitura** devolve o foco ao atalho. A primeira transcrição continua visível mesmo quando o filtro recupera campos. Confira cada dígito e a frase completa no original. A leitura automática não aprova o documento.

A v9.8 recuperou os três campos pendentes na reserva da v9.7, a data 15, a negação 20 e o valor 23. Os dois motores chegaram a 28/28 valores, 36/36 datas e 36/36 verificações de presença de “não” nesse lote usado no desenvolvimento.

## Auditoria independente

QA preparou três lotes de 36 PDFs sintéticos com datas, quantias e orações novas. Os dois primeiros revelaram falhas e passaram a ser testes de regressão. Apenas o terceiro mede o resultado em exemplos inéditos. Cada navegador repetiu os mesmos documentos. Não somar os dois como amostras independentes.

| Terceiro lote / Third sample | Chromium v9.7 → v9.8 | WebKit v9.7 → v9.8 |
|---|---|---|
| Valor exato / Exact amount | 17 → 24/28 | 18 → 25/28 |
| Data exata / Exact date | 34 → 34/36 | 34 → 34/36 |
| Presença de “não” / Negation marker | 36 → 36/36 | 36 → 36/36 |
| Oração completa / Whole statement | 30 → 30/36 | 30 → 29/36 |
| Valor válido incorreto / Wrong valid amount | 1 → 1/28 | 1 → 1/28 |
| Falsos positivos em controles / False positives on controls | 0 → 0/8 | 0 → 0/8 |

**Erro compartilhado.** No PDF 34, os dois motores e as duas versões leram R$ 7.536,43 no lugar de R$ 7.586,43. A comparação automática não detecta o erro quando as duas leituras concordam no valor. Outras três quantias no Chromium e duas no WebKit ficaram ausentes ou inválidas. As datas 07 e 34 falharam na leitura comparativa. O teste de negação mede uma palavra. A oração inteira, comparada sem diferenças de caixa, espaços ou pontuação final, perdeu um acerto líquido no WebKit. Mesmo totais estáveis podem esconder trocas de páginas.

## Decisões e limites

- O [filtro](../../ui/alternate.ts) mede regiões escuras e claras e exige vestígio numérico antes do reforço. Em imagens borradas ele ajusta o tratamento de marcas estreitas sob pontos. Um candidato sem essa proteção acrescentou um dígito. Foi descartado.
- A [seleção](../../ui/ocrChecks.ts) mantém no máximo uma tentativa extra em página inteira. Quando a segunda leitura já tem data e valor, mas perdeu uma negação, só aceita a alternativa se a linha negativa reaparecer inteira, sem duplicação, e os campos válidos forem preservados. É uma verificação de consistência, sem garantia de equivalência jurídica.
- Nos 240 PDFs anteriores, os acertos monetários passaram de 187 para 188/192 nos dois motores. Nos dois lotes de ajuste adicionais, o primeiro passou de 19 para 27/28 nos dois motores e o segundo de 20 para 26/28 no Chromium e de 21 para 28/28 no WebKit. [Primeira tentativa](pilot.json) e [segundo lote antes da correção](second.json). Não houve perda por página de valor, data ou presença de “não” na comparação final. Houve perdas na transcrição de frases.
- Os documentos usam modelos compartilhados e danos simulados. Esses resultados não estimam precisão em processos reais.

## Tempo local / Local timing

Quatro PDFs de desenvolvimento (v9.7, 15, 20, 23, 01), em série, alternando a ordem das versões. Mediana em milissegundos do clique até a atualização da tela, antes da pintura. A repetição reutiliza o modelo e o WASM em memória com um novo worker. O primeiro acesso baixa os dois recursos em loopback. O ensaio é pequeno, sem estimativa de tempo para a população de documentos.

| Mediana / Median (ms) | Chromium | WebKit |
|---|---|---|
| Primeiro uso / First read | 664 → 554 | 851 → 486 |
| Repetição / Repeat | 655 → 531 | 828 → 476 |

## English

On mobile, **View original** jumps to the selected page and **Back to transcript** restores focus. The first reading is preserved. Review the full sentence and every digit against the image.

The table reports the only untouched batch, with 12 damaged separators, 16 shadows, four malformed printed amounts and four empty controls. Both engines recovered seven more amounts. Dates and negation markers stayed flat. Exact statements declined by one in WebKit. On page 34 both readings shared the same incorrect amount. The eight controls cannot detect that kind of error. These are synthetic results, not a real-world accuracy estimate.

## Reprodução / Reproduction

Use Python 3.12, the [v9.4 environment](../v94/README.md), Playwright and local builds of 3a7e3ab and v9.8 on the indicated loopback ports. Use the current runner for both.

```sh
w=$(mktemp -d)
for batch in holdout98 reserve98 audit98; do
  python3 evaluation/v98/$batch.py "$w/$batch"
  for engine in chromium webkit; do
    for port in 18981 18991; do
      node evaluation/v94/read.cjs "$w/$batch" "$port" stress "$engine" > "$w/$batch-$engine-$port.jsonl"
    done
    python3 evaluation/v98/paired.py "$w/$batch/gold.json" "$w/$batch-$engine-18981.jsonl" "$w/$batch-$engine-18991.jsonl"
  done
done
python3 evaluation/v97/holdout97.py "$w/v97"
node evaluation/v98/timing.cjs "$w/v97" 18981 18991 webkit
node evaluation/v98/timing.cjs "$w/v97" 18981 18991 chromium
```

Keys final, holdout and audit refer to holdout98, reserve98 and audit98 respectively. Earlier keys follow [v9.7](../v97/README.md). The mobile test expects two.pdf containing v9.7 pages 15 and 20, in that order, in the supplied folder.
