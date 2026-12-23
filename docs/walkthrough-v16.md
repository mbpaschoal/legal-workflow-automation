# LegalFlow AI v16 · Uma urgência em trânsito

[Vídeo PT](pilot-pt.webm) · [English video](pilot-en.webm) · [Estudo / Case study](case-v16.md)

## Português

1. Abra o [piloto](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot). Deixe Banco digital, Analista, Antes de gravar e a omissão marcados.
2. Envie três peças fictícias. Duas ficam gravadas. Reenvie. Os três registros aparecem, sem duplicação. O pedido U-01 continua com prioridade normal por causa da falha simulada.
3. Troque para Advogado. A página 2 de U-01 pede suspensão imediata. A página 3 de P-02 cita outro processo. Escolha a evidência de U-01 e corrija a prioridade. O contador passa de zero para uma urgência.
4. Reduza o volume de 300 para 150 casos por mês. O saldo anual simulado passa de R$ 560 para −R$ 2.140. Expandir fica indisponível. Volte a 300, escolha Expandir e exporte o resumo JSON. Reiniciar apaga o estado da simulação, preservando o arquivo baixado.
5. Para testar o outro incidente, escolha a interrupção após gravar. Há três registros mas falta uma confirmação. Ao reenviar, o sistema reconhece o mesmo ID.

As gravações são silenciosas e usam o caso do banco. O site não executa a restauração SQLite. Veja a [operação local](../pilot/README.md).

## English

1. Open the [pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot-en) as the bank analyst. Keep the pre-save interruption and missed priority enabled.
2. Send the three synthetic filings. Two are saved. Retry to recover the third without duplicates. U-01 still has normal priority because the example deliberately missed the urgent request.
3. Switch to Lawyer. U-01 requests immediate suspension on page 2. P-02 cites a different case on page 3. Select U-01 as the reason and correct priority. One urgent filing is now visible.
4. Change monthly volume from 300 to 150. Simulated annual net benefit falls from BRL 560 to −2,140 and expansion is disabled. Return to 300, choose Expand and download the JSON. Reset clears the simulation. Downloaded files remain on your device.
5. For a second exercise, choose the post-save interruption. Three records are saved but one confirmation is missing. Retry confirms the same ID.

The silent walkthroughs show the bank example. SQLite recovery requires the separate [local exercise](../pilot/README.md).
