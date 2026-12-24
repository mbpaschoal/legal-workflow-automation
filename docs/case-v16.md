# Estudo de caso · LegalFlow AI v16.3

[Simulação PT](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot) · [Roteiro](walkthrough-v16.md) · [Avaliação](../evaluation/v16/README.md)

Uma equipe jurídica fictícia prepara uma defesa. O lote inclui U-01, com pedido de suspensão imediata na página 2, e P-02, que cita uma decisão de outro processo na página 3. M-03 trata do mérito. O analista reenvia o lote após uma falha. O advogado confere a fonte de U-01, corrige a prioridade e decide se propõe outro lote. Um pedido ainda exige decisão judicial.

Se o pedido ficar na fila comum, a defesa pode demorar a examiná-lo. A equipe pode comparar o custo de repetir a triagem com o de conferir a prioridade na origem. A simulação não mede quanto tempo um escritório economizaria.

## Arquitetura e alternativas

A interface React calcula o cenário em memória e gera um JSON no navegador. O [motor Python e SQLite](../pilot/README.md) roda separadamente. Uma planilha simplificaria o registro de prioridades, mas deixaria a conferência de fontes e reenvios a cargo da equipe. Integrar o sistema jurídico real exigiria autenticação, regras de acesso e validação próprias.

## Evidências e limites

O motor v16 processou lotes sintéticos de 30, 300 e 900 registros, três vezes por volume, em ensaio local sem rede, PDFs ou OCR. Nos dois cenários de recuperação, a cópia ficou um lote atrás. A comparação com a origem preservada terminou em até 25,354 ms, sem divergência final. Veja os [resultados](../evaluation/v16/operational-results.json) e as [condições do teste](../evaluation/v16/README.md).

Oito percursos automatizados no navegador verificaram o exemplo em dois idiomas e dois motores. O saldo anual de R$ 560 do banco fictício cai para −R$ 2.140 ao reduzir o volume mensal de 300 para 150 casos. São projeções com premissas editáveis. O ensaio não mediu adoção, retorno financeiro ou precisão jurídica em uso real. A revisão e a decisão permanecem humanas. [Créditos](../CREDITS.md).

## English

[Open the pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot-en) · [Walkthrough](walkthrough-v16.md#english)

A fictional legal team is preparing a defense. U-01 requests immediate suspension on page 2. P-02 cites a ruling from another case on page 3. M-03 concerns the merits. After a delivery failure, the analyst retries the batch. The lawyer checks U-01 against its source, corrects the priority and decides whether to propose another batch. A request still awaits a court decision.

A request left in the routine queue could delay the legal team’s review. The team can compare the cost of repeating intake with the cost of checking priority at the source. This simulation does not measure actual time saved at a law firm.

## Architecture and alternatives

React calculates the scenario in browser memory and generates a local JSON file. The separate [Python and SQLite engine](../pilot/README.md) runs locally. A spreadsheet would simplify priority tracking while leaving source checks and retries to the team. A live legal-system integration would need its own authentication, access rules and validation.

## Evidence and limits

The v16 engine processed synthetic batches of 30, 300 and 900 records three times per volume in a local test without network calls, PDFs or OCR. In both recovery scenarios, the copy was one batch behind. Comparison with the surviving source finished in up to 25.354 ms with no remaining differences. See the [results](../evaluation/v16/operational-results.json) and [test conditions](../evaluation/v16/README.md).

Eight automated browser journeys covered two languages and two browser engines. The fictional bank's modeled annual net benefit falls from BRL 560 to negative BRL 2,140 when monthly volume drops from 300 to 150 cases. These figures depend on editable assumptions. The exercise did not measure real adoption, financial returns or legal accuracy. A person reviews the source and makes the decision.
