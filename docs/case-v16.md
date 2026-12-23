# Estudo de caso · Piloto LegalFlow AI v16

[Simulação PT](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot) · [Roteiro](walkthrough-v16.md) · [Avaliação](../evaluation/v16/README.md)

Uma equipe jurídica fictícia recebe um lote com um pedido urgente. Uma interrupção pode impedir a gravação ou perder a confirmação após gravar. A pessoa analista reenvia o lote. O advogado compara a página do pedido com um precedente de outro processo e corrige a prioridade quando necessário. A decisão de expansão depende da conferência e das premissas econômicas.

## Arquitetura e alternativas

A interface React calcula o cenário no navegador, mantém o estado em memória e gera o JSON localmente. O [motor Python/SQLite](../pilot/README.md) é um exemplo separado, executado localmente. Uma planilha seria simples para registrar prioridades, mas exigiria conciliar reenvios e localizar fontes manualmente. Uma integração real exigiria autenticação, governança e validação próprias. A simulação permite examinar essas decisões sem acessar sistemas externos.

## Evidências e limites

No exercício offline, cada lote de 30, 300 e 900 registros sintéticos foi processado três vezes. Nos dois cenários de recuperação, a cópia ficou um lote atrás e foi reconciliada em até 25,354 ms com a origem ainda disponível, sem divergência final. Foram simulações locais separadas da tela.

Os [testes operacionais](../evaluation/v16/operational-results.json) medem cargas sintéticas locais, interrupções simuladas e recuperação. As condições e os limites estão no [relatório](../evaluation/v16/README.md). Os valores econômicos da interface são hipóteses editáveis. Não demonstram retorno financeiro, uso real ou precisão jurídica. A decisão profissional continua humana. [Créditos](../CREDITS.md).

## English

[Open the pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot-en) · [Walkthrough](walkthrough-v16.md#english)

A fictional legal team receives an urgent batch. An interruption can prevent a write or lose its acknowledgement after the write. The analyst retries. A lawyer checks the request against the source page, distinguishes a precedent from the current request and corrects priority when needed. The expansion decision uses the reviewed evidence and editable assumptions.

React calculates the scenario in browser memory and exports JSON locally. The separate Python/SQLite engine requires local setup. A spreadsheet would be simpler for recording priorities but would require manual reconciliation and source lookup. A real integration would require its own authentication, governance and validation.

The offline exercise ran three repetitions at each batch size of 30, 300 and 900 synthetic records. Both recovery cases started one batch behind and reconciled in at most 25.354 ms with no remaining discrepancies. This required the authoritative source to remain available. These are separate local tests, not browser timings.

[Operational results](../evaluation/v16/operational-results.json) cover local synthetic workloads and simulated faults. Economic figures are assumptions. No actual adoption, financial return or legal accuracy is established. Human review remains necessary.
