# A urgência chegou? · Did the urgent case arrive?

[Experimentar em português](https://mbpaschoal.github.io/legal-workflow-automation/v16.2/#pilot) · [Open in English](https://mbpaschoal.github.io/legal-workflow-automation/v16.2/#pilot-en) · [Roteiro / Walkthrough](../../docs/walkthrough-v16.md) · [Operação local / Local operation](../../pilot/README.md)

## Português

A revisão editorial v16.2 usa o motor e as medições da v16. No navegador, o lote contém três trechos fictícios. Como Analista, interrompa o envio e reenvie. Antes da gravação, dois registros ficam salvos. Depois da gravação, os três ficam salvos e falta uma confirmação. Confira os três IDs após o reenvio. Como Advogado, confira o pedido de U-01 na página 2. P-02 cita um precedente na página 3. Uma omissão de prioridade impede ampliar o lote até a revisão. Os [valores de referência](oracle.json) e o [teste de navegador](journey.cjs) verificam esses resultados.

O cálculo de 12 meses usa as hipóteses da [v14](../v14/README.md). A análise manual leva 12 minutos a R$ 50/h. Ambos os fluxos incluem 4 minutos de revisão a R$ 120/h. O benefício hipotético considera a parcela da capacidade convertida em economia. O saldo subtrai os custos. Um teste de arredondamento cobre o meio centavo. Com volume 801, adesão 1%, conversão 5%, análise de 11 minutos, implantação de R$ 4 e mensalidade zero, benefício e custo ficam em R$ 4. O saldo zero impede expansão.

O ensaio local de aceitação da v16 cobriu Chromium e WebKit, dois idiomas e larguras de 320 e 1280 px. As oito jornadas passaram, incluindo retorno ao histórico, contraste, teclado, exportação e entradas inválidas. O tempo automatizado não mede produtividade humana. As telas menores foram emuladas. A revisão editorial conserva os resultados técnicos da v16.

**Motor local.** A [integração](../../pilot/integration.py) aceita dois contratos. Repetir o mesmo conteúdo preserva o registro. Uma correção humana mantém a fonte e a prioridade corrigida. O motor rejeita prioridade urgente em precedentes e pedidos de mérito. A restauração exige uma origem de referência preservada. O teste não demonstra recuperação após perda total da origem.

[Resultados operacionais](operational-results.json) em Darwin arm64, Python 3.14.7 e SQLite 3.53.1. Foram três repetições por volume, com gravações sequenciais e janela de até 30 segundos por repetição. A tabela mostra a mediana da vazão e o p95 de gravação. O pico de memória residente foi 31,95 MiB. O alerta por consulta imediata levou até 1,922 ms. A recuperação levou até 25,354 ms, com o lote pendente conciliado sem divergências. O ensaio excluiu PDF, OCR, rede e notificações.

| Registros | Mediana de registros/s | P95 de gravação (ms) |
|---:|---:|---:|
| 30 | 831,73 | 0,923 |
| 300 | 1088,04 | 0,845 |
| 900 | 1045,86 | 0,903 |

O [ensaio de implantação](rollout.md) acrescenta treinamento, resistência, suporte e reversão fictícios. Um chamado crítico aberto impede expansão até o reteste. O banco e a banca recebem decisões distintas. Nenhum resultado autoriza produção.

## English

The v16.2 editorial revision uses the v16 engine and measurements. The browser holds three fictional excerpts. As the Analyst, interrupt delivery and retry. If the interruption happens before saving, two records remain. If it happens after saving, all three records are there and one acknowledgement is missing. Check the three IDs after retrying. As the Lawyer, verify the request in U-01 on page 2. P-02 cites a precedent on page 3. An unresolved priority omission blocks expansion until review. The [reference values](oracle.json) and [browser test](journey.cjs) check these outcomes.

The 12-month calculation uses the [v14 assumptions](../v14/README.md). Manual analysis takes 12 minutes at BRL 50/hour. Both workflows include 4 minutes of review at BRL 120/hour. The hypothetical benefit counts the share of freed capacity converted into savings. Net benefit subtracts costs. A rounding test covers half a cent. At 801 cases, 1% adoption, 5% conversion, 11 minutes of assisted analysis, BRL 4 setup and zero monthly cost, benefit and cost both equal BRL 4. Break-even blocks expansion.

The local v16 acceptance test covered Chromium and WebKit, two languages and widths of 320 and 1280 px. All eight journeys passed, including history navigation, contrast, keyboard use, export and invalid inputs. Automated timing does not measure human productivity. Smaller screens were emulated. The editorial revision retains the v16 technical results.

**Local engine.** The [integration](../../pilot/integration.py) accepts two contracts. Retrying identical content preserves the record. A human correction retains the source and corrected priority. The engine rejects urgent priority for precedents and merits. Restoration requires a surviving authoritative source. The test does not establish recovery after total loss of that source.

[Operational results](operational-results.json) came from Darwin arm64, Python 3.14.7 and SQLite 3.53.1. Each volume ran three times with sequential writes and a window of up to 30 seconds per run. The table shows median throughput and p95 commit time. Peak resident memory was 31.95 MiB. Immediate polling detected the issue in up to 1.922 ms. Recovery took up to 25.354 ms and reconciled the pending batch with no differences. The test excluded PDFs, OCR, network calls and notifications.

| Records | Median records/s | P95 commit (ms) |
|---:|---:|---:|
| 30 | 831.73 | 0.923 |
| 300 | 1088.04 | 0.845 |
| 900 | 1045.86 | 0.903 |

The [rollout exercise](rollout.md) adds simulated training, resistance, support and rollback. An open critical ticket blocks expansion until retested. The bank and law firm receive different decisions. These results do not authorize production.

## Reprodução local / Local reproduction

Use Python 3.12+ and Node 24. Install Playwright 1.62.1 with Chromium and WebKit available to Node. The optional historical URL must share the build's origin. The load runner creates temporary local databases. Never run a load test against a public service.

```sh
python3 -B -m unittest pilot.test_integration evaluation.v16.test_operations evaluation.v16.test_rollout
python3 -B -m evaluation.v16.operations
python3 -B -m evaluation.v16.rollout
node --test ui/pilot.test.mjs
```

Após o build do [README](../../README.pt-BR.md), gere a amostra e sirva a pasta compilada. Execute o último comando em outro terminal. Para testar o histórico, acrescente a URL de um build histórico na mesma origem.

After the [UI build](../../README.md), generate the fixture and serve the compiled directory. Run the last command in another terminal. To test history, append the URL of a historical build on the same origin.

```sh
python -m src.api
python -m http.server 19711 --bind 127.0.0.1 --directory ui/dist
node evaluation/v16/journey.cjs http://127.0.0.1:19711/
```

[Manifesto da v16.2 / v16.2 manifest](../v16.2/manifest.json) · [Fontes e créditos / Sources and credits](../../CREDITS.md)

O manifesto identifica os arquivos estáticos desta revisão. Para repetir a comparação de OCR da v16, siga o [protocolo v13](../v13/README.md) e passe o caminho do JSON gerado a `python3 -B -m evaluation.v16.check_ocr`. Os 24 campos por navegador reproduziram os resultados anteriores. Nos 12 códigos mistos, o Chromium acertou um e o WebKit nenhum. Confira esses códigos na imagem.

The manifest lists the static files for this revision. To reproduce the v16 OCR comparison, follow the [v13 protocol](../v13/README.md) and pass the resulting JSON path to `python3 -B -m evaluation.v16.check_ocr`. All 24 fields per browser matched the earlier results. Of the 12 mixed codes, Chromium read one exactly and WebKit read none. Check these codes against the image.
