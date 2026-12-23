# v16 · A urgência chegou? / Did the urgent case arrive?

[Acionar no navegador](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot) · [Open in English](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot-en) · [Passo a passo / Walkthrough](../../docs/walkthrough-v16.md) · [Operação local / Local operation](../../pilot/README.md)

## Português

**No navegador.** Três textos fictícios já estão no pacote. A tela calcula as transições e os valores em memória. Interromper antes da gravação deixa dois registros e uma pendência. Interromper depois deixa três registros e uma confirmação pendente. Reenviar duas vezes mantém três IDs. O advogado verifica o pedido na página 2 de U-01, em vez de tratar o precedente de P-02 como novo pedido. A omissão crítica ainda aberta impede ampliar o lote, mesmo com saldo positivo. Confira os [valores de referência](oracle.json) e o [teste de navegador](journey.cjs).

O piloto usa a hipótese da [v14](../v14/README.md) com 12 meses, taxa de R$ 50/h para análise, revisão mantida e benefício arredondado em centavos antes de calcular o saldo. Um caso de meio centavo foi corrigido. Com volume 801, adesão 1%, conversão 5%, análise de 11 minutos, implantação de R$ 4 e mensalidade zero, o benefício é R$ 4,00, saldo zero e expansão bloqueada.

O ensaio local de aceitação usou Chromium e WebKit, português e inglês, larguras de 320 e 1280 px. As oito jornadas passaram, incluindo ida e volta ao histórico, contraste das fontes após correção, teclado, exportação, cenários econômicos negativos, campos inválidos e sessões separadas. A duração automatizada não mede compreensão ou velocidade humana. As telas menores são emulações.

**No computador.** O [ERP fictício](../../pilot/integration.py) lê dois contratos. Um reenvio de mesmo conteúdo não altera o registro. Uma correção explícita pelo revisor mantém a fonte e a prioridade corrigida. Precedente e mérito com prioridade urgente são rejeitados. Na restauração, uma cópia isolada depende de uma base de referência disponível para reconciliar os fatos. A simulação não demonstra recuperação após perda total da origem.

[Resultados locais](operational-results.json) em Darwin arm64, Python 3.14.7, SQLite 3.53.1. Três repetições por volume com gravações sequenciais, dois perfis e uma janela de até 30 s por repetição. P95 de gravação por entrada e mediana da vazão de ponta a ponta. O máximo observado foi 31,95 MiB de memória residente. O alerta por consulta imediata levou até 1,922 ms. A recuperação levou até 25,354 ms e reconciliou o lote pendente sem divergências. Os valores se aplicam a este ensaio, sem PDF, OCR, rede ou garantia de desempenho futuro.

| Registros / Records | Vazão mediana / Median records per second | P95 gravação / Commit (ms) |
|---:|---:|---:|
| 30 | 831.73 | 0.923 |
| 300 | 1088.04 | 0.845 |
| 900 | 1045.86 | 0.903 |

O [ensaio de implantação](rollout.md) testa a decisão com perfis, treinamento, resistência, suporte, veto e reversão sintéticos. Uma falha crítica adicional impede expansão até correção e reteste. A tela exercita a decisão sobre o lote. A implantação simulada acrescenta condições de adoção e suporte. Nenhuma das duas autoriza produção.

## English

The browser handles three packaged fictional excerpts. A failure before saving leaves two records. A lost acknowledgement leaves three records with one pending confirmation. Retry and compare the three IDs. A lawyer verifies U-01 against page 2 and rejects P-02 as a source of new urgency. Expansion requires human verification, full delivery and a positive modeled net benefit. A half-cent rounding regression at break-even is covered. The eight local browser journeys used isolated contexts, Chromium and WebKit, two languages and two viewport widths. No human productivity or mobile hardware was measured.

The separate offline exercise tests two input formats, repeated delivery, human corrections, quarantine, recovery and reconciliation against a surviving authoritative source. The table shows three runs at each synthetic volume. Peak RSS was 31.95 MiB. Immediate local polling detected the issue in at most 1.922 ms. Recovery took up to 25.354 ms with no remaining differences. These sequential measurements exclude OCR, PDFs, real network calls and notifications. No safe throughput above 900 records is inferred. The [rollout exercise](rollout.md) adds synthetic adoption, support and change management criteria to the browser scenario.

## Reprodução / Reproduction

Use Python 3.12+ on macOS or Linux and Node 24. The browser test expects Playwright 1.62.1 with Chromium and WebKit available to Node. The optional historical URL must be on the same origin as the new build. The load runner creates temporary local databases only. Never point a load run at a public service.

    python3 -B -m unittest pilot.test_integration evaluation.v16.test_operations evaluation.v16.test_rollout
    python3 -B -m evaluation.v16.operations
    python3 -B -m evaluation.v16.rollout
    node --test ui/pilot.test.mjs

Após o build descrito no [README](../../README.pt-BR.md), gere a amostra e sirva apenas a pasta compilada. Execute o último comando em outro terminal. A segunda URL é opcional e serve para testar o retorno à versão histórica na mesma origem.

After the [UI build](../../README.md), generate the fixture and serve only the compiled directory. Run the last command in another terminal. Append a second URL only when hosting the historical build separately on the same origin.

    python -m src.api
    python -m http.server 19711 --bind 127.0.0.1 --directory ui/dist
    node evaluation/v16/journey.cjs http://127.0.0.1:19711/

[Package hashes](manifest.json) identify this static build. For the OCR regression, use the [v13 protocol](../v13/README.md) with build12f and build16e and check the output using python3 -B -m evaluation.v16.check_ocr followed by the JSON path. The 24 fields per engine reproduced the earlier aggregates. The mixed-code limitations remain. [Sources and credits](../../CREDITS.md).
