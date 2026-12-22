# Iniciais bancárias individuais · v9.2

[English](#english) · [Demonstração](https://mbpaschoal.github.io/legal-workflow-automation/) · [Créditos](../../CREDITS.md)

Onze iniciais em texto publicadas no Jus Navigandi, inéditas no acervo consultado. Quatro têm indicação editorial de ajuizamento ou réplica associada. Sete descrevem casos individuais sem confirmação de protocolo. Nenhuma foi autenticada nos autos. Excluímos modelos explícitos, ações coletivas e decisões. A seleção é pequena e intencional. Não mede OCR, paginação judicial ou desempenho no mercado.

| Rodada | Inicial e fluxo | Pedido marcado | Valor visível | Urgência |
|---|---:|---:|---:|---:|
| v9.1 nos 11 textos | 0/11 | 1/11 | 5/8 | 9/11 |
| Desenvolvimento após ajuste | 5/5 | 5/5 | 4/4 | 5/5 |
| Reserva na primeira passagem | 4/4 | 4/4 | 2/3 | 4/4 |
| Lote adicional na primeira passagem | 1/2 | 1/2 | 0/1 | 2/2 |
| Último reteste editorial antes do descarte | 11/11 | 11/11 | 8/8 | 11/11 |

Nas quatro peças com evidência editorial mais forte, duas de ajuste e duas reservadas, o mapa recuperou os quatro pedidos e sugeriu os quatro fluxos. Nas duas reservadas havia um valor legível e um oculto. Ambos foram tratados corretamente. Nos sete textos complementares, o reteste recuperou sete pedidos e fluxos. Os três valores ocultos do conjunto completo ficaram sem quantia.

**O que muda na prática.** O mapa reconhece o ato de propor a ação, destaca pedidos finais e sinaliza trechos para conferência. A pessoa confirma que representa o réu e que a peça veio da contraparte. Só então aparece o roteiro de contestação. Uma sugestão pode diferir da fila. A triagem persistida v8.2 continua com 5/8 valores, quatro urgências reconhecidas entre seis e nenhum falso alerta nos cinco negativos. Os três valores recuperados e os dois alertas adicionais são sugestões de revisão. Não modificam aprovação, prioridade ou prazo.

## Como medimos

- Gabarito manual por leitura editorial antes de executar o classificador. Uma expressão de mérito por peça, no trecho final de até 3.600 caracteres, deve aparecer literalmente em Pedidos na mesma seção. Não é uma avaliação de todos os pedidos. Os 164 trechos finais do mapa conferiram com a seção de origem.
- O teste chama o leitor, o perfil, o mapa e o fluxo com papel e origem conhecidos. Acurácia de valor exige centavos exatos. Para urgência, comparamos presença e ausência de pedido com os alertas da triagem ou do mapa. O reteste teve seis verdadeiros positivos e cinco verdadeiros negativos. A seleção contém apenas iniciais, portanto não estima a especificidade do classificador.
- Separação antes dos ajustes por autoria e texto, com hashes distintos e similaridade de Jaccard máxima inferior a 5,4% em sequências de cinco palavras. Temas podem se repetir. Sem números de processo, não é possível garantir independência por processo. O mesmo avaliador leu e ajustou as regras. A reserva ficou fora da execução até congelar a primeira correção. O lote adicional foi separado antes da segunda. Os erros dessas passagens orientaram novos ajustes. A versão publicada ainda não passou por outra validação independente em peças reais.
- O texto editorial foi dividido por seção e, quando necessário, por limite de tamanho. O corpus foi descartado. Para repetir controles sintéticos, execute `node --test evaluation/v92/*.test.mjs ui/brief.test.mjs` com Node 24. [Controles independentes](context.test.mjs) · [Regressão](opening.test.mjs) · [Perfil](../../ui/documentProfile.ts) · [Mapa](../../ui/brief.ts).

Após o descarte, a revisão independente motivou ajustes no contexto entre orações, nas negativas e na conferência de valores entre linhas. Esses ajustes foram validados apenas com controles sintéticos. As medições editoriais correspondem à revisão imediatamente anterior.

## English

Eleven previously unused individual banking complaints came from editorial publications. Four had filing indicators or a related reply. Seven were supplementary examples. Court filing status was not independently verified. The study covers text, not original PDFs, OCR or court pagination.

The first four held-out cases yielded 4/4 workflows, 4/4 targeted requests, 2/3 visible amounts and 4/4 urgency decisions. Two further cases yielded 1/2, 1/2, 0/1 and 2/2 respectively. After tuning, all eleven workflows and selected requests matched, with eight exact visible amounts and three abstentions on masked amounts. The last editorial rerun preceded corpus disposal. Later changes to clause context, negation and amount continuations were tested on synthetic examples only. These figures describe the pre-disposal revision. Performance on new cases remains uncertain. Review hints leave existing queue values, priority and human approvals unchanged.
