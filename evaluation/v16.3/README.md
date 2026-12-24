# Pedidos sem título · Requests without headings

[Regra / Rule](../../ui/requests.ts) · [PDF](../../ui/pdf.ts) · [Testes / Tests](../../ui/direct.test.mjs) · [Manifesto / Manifest](manifest.json) · [Créditos / Credits](../../CREDITS.md)

## Português

Na versão anterior, retirar o título “Dos pedidos” podia fazer um pedido desaparecer do mapa mesmo com alerta na fila. Agora uma frase curta como “Requer a concessão de tutela de urgência.” pode aparecer como possível pedido com o trecho e a página. Abra a fonte e confira quem pede e se houve decisão. O piloto usa registros fixos. A extração ocorre na leitura do documento.

Cada rodada sintética reservou 18 pedidos diretos e 18 controles. A tabela mostra quantos pedidos o mapa encontrou na primeira leitura de cada amostra. As regras mudaram entre rodadas. Na segunda, a negativa dizia respeito ao contrato. Na terceira, o terceiro usava o cartão. Ajustamos os dois casos.

| Rodada / Round | v16.2 | Primeira leitura / First pass | Falsos positivos / False positives |
|---|---|---|---|
| 1 | 0/18 | 18/18 | 0/18 |
| 2 | 0/18 | 17/18 | 0/18 |
| 3 | 0/18 | 17/18 | 0/18 |
| 4 | 0/18 | 18/18 | 0/18 |
| 5 | 0/18 | 18/18 | 0/18 |
| 6 | 0/18 | 18/18 | 0/18 |

Após a quarta rodada, uma revisão adicional identificou duas condições futuras e um relato de outra parte marcados indevidamente. A regra passou a excluir esses casos e a pedir conferência de autoria e condições nos demais achados sem título. Após a quinta, corrigimos uma regressão que podia substituir horários, valores e pedidos numerados por sugestões. Na sexta, um pedido repetia uma frase anterior. Excluído o par inteiro, a regra final recuperou 17/17 pedidos e marcou 0/17 controles inéditos. Nas cinco anteriores, o reteste recuperou 90/90 pedidos, com página e trecho, sem falsos positivos em 90 controles. Os pares compartilham estruturas. Os resultados só descrevem essas frases. Uma citação pode desativar a nova regra até o fim do documento e ocultar um pedido legítimo. A prioridade da fila continua independente.

## English

Removing the heading could hide a request from the map even when the queue flagged it. The reader now surfaces short, explicit requests with the original page and excerpt. Check who made the request and whether the court ruled on it. The pilot uses fixed records. The document reader runs the extraction.

Each synthetic round paired 18 requests with 18 controls. The table reports first use of each set as the rule evolved. The second round missed a disputed contract. The third missed a card used by someone else. After round four, reviewers found three false matches outside the sets involving future conditions and reported speech. The reader now excludes those cases and asks users to verify the speaker and conditions on new matches. After round five, we fixed a regression that could displace existing deadlines, amounts and numbered requests. One request in round six repeated an earlier sentence. Excluding its entire pair, the final rule recovered 17/17 fresh requests and flagged none of 17 controls. Replaying the first five sets recovered 90/90 requests with the correct page and excerpt and flagged none of 90 controls. These examples share wording patterns and cannot establish accuracy on real filings. A quotation can suppress this fallback for the rest of a file. Queue priority is independent.

### Regressão pública / Public regression

Com Node.js 24, execute na raiz do projeto. O teste público cobre exemplos de desenvolvimento. As reservas ficam separadas.

With Node.js 24, run from the project root. This public test covers development examples. The reserved sets are separate.

```sh
node --test ui/direct.test.mjs
```
