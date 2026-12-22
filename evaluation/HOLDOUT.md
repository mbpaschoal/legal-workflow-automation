# Petições inéditas · Unseen petitions

## Leitor v5 · 22/12/2026

| Conjunto | Prioridade | Valor ou abstenção prevista | Ambos |
|---|---:|---:|---:|
| 14 conhecidas, leitor v4 | 13/14 | 8/14 | 8/14 |
| 14 conhecidas, leitor v5 | 14/14 | 13/14 | 13/14 |
| 8 novas, primeira execução v5, gabarito original | 8/8 | 5/8 | 5/8 |
| Mesma execução, gabarito revisado | 8/8 | 6/8 | 6/8 |
| 8 reaproveitadas após ajuste, gabarito revisado | 8/8 | 8/8 | 8/8 |

Nas 14 conhecidas, o leitor recuperou o pedido de antecipação e cinco valores. Detectou 9 pedidos em 9 sem falsos alertas entre 5 negativos. Preencheu 12 das 13 quantias esperadas. Uma capa sem texto manteve o bloqueio da quantia. Os outros 32 casos conhecidos conservaram os dois campos corretos.

As oito novas iniciais públicas vieram de uma única instituição, com 304 páginas e apenas um caso negativo. Definimos as referências antes da primeira execução. A inspeção posterior de uma divergência entre algarismos e extenso mostrou que a referência numérica original deveria exigir abstenção. Preservamos os dois resultados. Em dois outros documentos, o verbo de atribuição de valor estava dividido no hífen entre linhas. Após ajustar essa quebra, recuperamos os dois valores e mantivemos a abstenção por conflito. O último resultado mede regressão. Não há estimativa independente da versão final.

**English** · On 14 known cases, v5 recovered the missed urgent request and five amounts. The first pass on eight additional documents matched both fields in five cases against the original labels. One reference was corrected after visual inspection revealed conflicting figures and words, bringing the same run to six matches. Fixing line breaks recovered two more amounts. The final eight matches are regression results. Only one of the eight was a negative example.

## Medição inicial da v4

[Leitor congelado em d3d941a](https://github.com/mbpaschoal/legal-workflow-automation/tree/d3d941a) · 22/12/2026 · [Avaliador](holdout.py)

## Português

Avaliamos 14 iniciais públicas de ações coletivas, com 429 páginas. A seleção buscou peças sem pedido urgente atual e com referências a outras ações. Excluímos arquivos já registrados por URL ou SHA-256, documentos indisponíveis e peças acima do limite de 50 páginas. A seleção foi intencional. O gabarito foi definido antes da execução, com outro leitor de PDF e inspeção visual de páginas ambíguas, sem validação jurídica independente. O teste usou o leitor em lote local, sem n8n. Nenhum arquivo real integra a demonstração.

| Indicador / Metric | Resultado / Result |
|---|---:|
| Pedidos urgentes detectados / Urgent requests detected | 8/9 |
| Falsos alertas / False alarms | 0/5 |
| Prioridade correta / Correct priority | 13/14 |
| Valores numéricos recuperados / Numeric amounts recovered | 7/13 |
| Valores preenchidos incorretamente / Incorrect populated amounts | 0/7 |
| Abstenção prevista / Expected abstention | 1/1 |
| Prioridade e valor conforme gabarito / Both fields matched | 8/14 |
| Aviso de revisão / Review flag | 9/14 |

O leitor classificou um pedido de antecipação como menção. O aviso de revisão não recupera a posição na fila urgente. Dos seis valores esperados que ficaram em aberto, quatro tiveram sinais de ambiguidade, um foi bloqueado por página sem texto e um não foi identificado. O caso sem texto conta como omissão na recuperação do valor documental, embora a regra operacional exija abstenção. Em outro documento, a quantia malformada exigia campo vazio no próprio gabarito.

Os seis casos com divergência tiveram aviso. A amostra pequena e dirigida não permite projetar essas taxas para um escritório. Depois desta medição, o conjunto passa a servir para regressão. Novos ajustes exigem nova amostra para avaliar generalização.

## English

The frozen batch reader was evaluated on 14 previously unseen public collective claims (429 pages). We deliberately sought negative examples. References were recorded before inference using a separate PDF parser and targeted visual checks, without independent legal adjudication. One urgent request was treated as a mention. All six mismatched cases were flagged, but a review flag does not restore urgent queue position. Six expected numeric amounts were withheld, including one blocked by a page without extractable text. A separate malformed amount correctly stayed blank. This small targeted sample does not establish production accuracy.

## Conferir a métrica / Verify scoring

Somente agregados são publicados. Os PDFs reais e as referências individuais permanecem fora do repositório. O comando abaixo verifica a lógica com dados fictícios. Ele não reproduz a coleta privada.

Only aggregates are published. The command checks scoring on synthetic data. It does not reproduce the private collection.

```sh
python -m unittest evaluation.test_holdout
python -m evaluation.holdout gold.json observed.json
```

Use two JSON lists with unique matching string IDs, priority 1 or 2 and integer cents or null. Observations also require a boolean needsReview. For example, save the first list as gold.json and the second as observed.json.

```json
[{"id":"synthetic","priority":1,"cents":10000}]
```

```json
[{"id":"synthetic","priority":2,"cents":null,"needsReview":true}]
```

The example produces one missed request, one omitted amount and zero exact matches.
