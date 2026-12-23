# v12 · Pedidos, retificação e recuperação de lote

[Expectativas antes do ensaio](truth.json) · [Gerador](fixtures.py) · [Navegador](check.cjs) · [Fila](test_batch.py) · [Créditos](../../CREDITS.md)

O gabarito SHA-256 `365fb03bf9adae078ed545f55312694db96803da5390b6e00f1a9b4f09af36a5` foi fixado antes da leitura. Um processo fictício orienta o desenvolvimento e dois foram reservados. Os três compartilham uma estrutura de seis páginas. A versão de cinco páginas testa a ausência de retificação. A prioridade se refere a horários escritos no cenário, sem inferir prazo judicial. A verba de um pedido não equivale ao valor da causa.

Na interface, abra “Conferir duas tutelas”. Confira o pedido inicial e a retificação na página 6. Compare o orçamento na imagem da página 4, investigue a negativa e solicite cópia do anexo ilegível na página 5. A decisão é da pessoa revisora. A automação da pasta conserva o contrato anterior. Ela registra o arquivo e as falhas, sem executar o OCR ou persistir os achados complementares do navegador.

## Reprodução / Reproduction

Use a new temporary folder, local source build with demo API, Node 24, Playwright 1.62.1, Python 3.12, the API dependencies, Pillow 13 and ReportLab 4.4.10. Run from the repository root in a shell with the project UI dependencies installed. Use only generated inputs.

    export LEGALFLOW_V12_FIXTURES="$(mktemp -d)"
    export LEGALFLOW_V12_NODE_MODULES="$PWD/ui/node_modules"
    python3 -B evaluation/v12/fixtures.py "$LEGALFLOW_V12_FIXTURES"
    python3 -B -m unittest evaluation.v12.test_batch tests.test_inbox
    node evaluation/v12/check.cjs http://127.0.0.1:19711/build12/dist/ "$LEGALFLOW_V12_FIXTURES"
    node evaluation/v12/scans.cjs http://127.0.0.1:19711/build12/dist/ "$LEGALFLOW_V12_FIXTURES"

## English

One development case and two held-out synthetic cases share a six-page layout. Compare three main claims with two requests for relief, a conditional alternative, a cited case and a later correction. Times are quoted scenario data. They are not legal deadlines. Check the earlier refusal and quote on scan 4 manually and request a replacement for unreadable scan 5. The browser findings are distinct from the local folder service, which keeps its previous intake contract and has no automatic OCR. No real filings or automatic approvals.

## Resultados locais · 23/12/2026

O primeiro teste de Ponte e Horto revelou duas omissões de horário por motor. A correção reconhece “às 16:25 em 03/04/2027” dentro de uma tutela. Balsa e Planetário foram reservados para depois do ajuste. Os testes finais em português passaram em 23/23 por motor, inclusive o bloqueio de aprovação quando há um 81º achado. São verificações de comportamento em Chromium e WebKit, sem estimativa de acurácia populacional.

On page 4 the expected amount appeared in 6/6 browser runs across three cases. A partial word match for denial does not establish a correct transcription. Character errors remain. Page 5 produced no digits in 6/6 runs, with a short-text warning or empty output. Inspect the source before making a decision. The local batch suite passed seven tests. The keyboard regression passed eight journeys across both languages.

**Contraprova independente.** Uma quebra antes de “somente se” fez a alternativa subir à fila. Também houve confusão entre relato, desistência e pedido atual. O reteste cobre a versão em linha única, a quebra e a renovação com novo horário. Um trecho acima de 2.000 caracteres marca o resultado como parcial e exige revisão. Após a correção, 298 testes Node passaram e os 46 controles de navegador foram repetidos.

**Independent challenge.** Line wrapping previously promoted a conditional alternative. Tests now cover both layouts, prior denials, withdrawal, reported speech and renewed relief. An oversized excerpt flags incomplete results. This rule set covers the tested language patterns only.
