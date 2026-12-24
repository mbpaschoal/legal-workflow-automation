# LegalFlow AI v16.3 · Uma urgência em trânsito

[Vídeo PT](pilot-pt.webm) · [English video](pilot-en.webm) · [Estudo / Case study](case-v16.md)

## Português

O LegalFlow AI ajuda equipes jurídicas a organizar a análise de pedidos. Nesta simulação, os documentos podem chegar sem o alerta de urgência. O advogado confere a fonte e avalia se o risco de atraso e o tempo gasto para refazer a triagem justificam o investimento.

1. Abra o [piloto](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot). Escolha Banco digital e Analista. Mantenha a interrupção antes de gravar e a omissão de prioridade.
2. Envie as três peças fictícias. Dois registros ficam salvos. Reenvie para recuperar U-01. Os três IDs aparecem uma única vez, mas U-01 ainda tem prioridade normal.
3. Troque para Advogado. U-01 pede suspensão imediata na página 2. P-02 cita uma decisão de outro processo na página 3. Selecione a fonte de U-01 e corrija a prioridade. O contador passa de zero para uma urgência.
4. Reduza o volume de 300 para 150 casos por mês. O saldo anual simulado cai de R$ 560 para −R$ 2.140. Expandir fica indisponível. Volte a 300, escolha Expandir e exporte o resumo JSON. Reiniciar limpa a simulação. Confira os downloads do navegador. Reiniciar não apaga arquivos já salvos.
5. Após o vídeo, teste o segundo cenário. Reinicie e escolha a interrupção após gravar. Os três registros ficam salvos, com uma confirmação pendente. Reenvie para confirmar o mesmo ID.

Os vídeos silenciosos mostram o caso do banco. O texto descreve as ações e os resultados. A restauração SQLite exige o [exercício local](../pilot/README.md).

## English

LegalFlow AI helps legal teams prioritize requests. In this simulation, a filing can arrive without its urgency flag. The lawyer checks the source and weighs the risk of delay and the cost of repeating the review against the cost of the pilot.

1. Open the [pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot-en). Choose Digital bank and Analyst. Keep the interruption before saving and the missed priority enabled.
2. Send the three fictional filings. Two records are saved. Retry to recover U-01. Each ID appears once, but U-01 still has normal priority.
3. Switch to Lawyer. U-01 requests immediate suspension on page 2. P-02 cites a ruling from another case on page 3. Select U-01 as the source and correct its priority. The count rises from zero to one urgent filing.
4. Change monthly volume from 300 to 150. Modeled annual net benefit falls from BRL 560 to negative BRL 2,140. Expand becomes unavailable. Return to 300, choose Expand and export the JSON summary. Reset clears the simulation. Check your browser’s downloads. Reset does not delete a saved file.
5. Try a second scenario after the video. Reset and select the interruption after saving. All three records are saved, with one confirmation pending. Retry to confirm the same ID.

The silent videos show the bank scenario. The text describes the actions and results. SQLite restoration requires the [local exercise](../pilot/README.md).
