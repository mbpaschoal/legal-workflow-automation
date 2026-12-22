# Petições inéditas · Unseen petitions

[Contestações reais na v6.1 · Unseen defenses](defenses/) — 20 PDFs, 356 páginas, 7 falsos alertas de urgência.

## Negativas e oposição · Denials and opposition

**Teste inicial.** Congelamos a [v6](https://github.com/mbpaschoal/legal-workflow-automation/tree/9d9a1e0) e registramos as referências antes de executar o leitor em 13 PDFs públicos, 342 páginas. Conferimos os hashes contra 65 documentos anteriores. Duas manifestações pertencem ao mesmo processo. Os textos foram conferidos com um segundo leitor de PDF e inspeção visual de trechos selecionados. São rótulos de trabalho do projeto, sem arbitragem jurídica independente.

| Grupo / Group | Páginas / Pages | Prioridade na v6 / v6 priority | Repetição v6.1 / v6.1 replay |
|---|---:|---:|---:|
| Iniciais, duas com liminar e quatro sem pedido / Initial filings | 132 | 6/6 | 6/6 |
| Oposição ou indeferimento / Opposing submissions | 169 | 5/5 | 5/5 |
| Agravo com pedido renovado / Appeal | 18 | 1/1 | 1/1 |
| Parecer favorável, avaliação exploratória / Favorable opinion, exploratory | 23 | 0/1 | 0/1 |

Na classificação principal, os três documentos com pedido atual e os nove negativos foram distinguidos. Nas três peças positivas, a cobertura das páginas de referência passou de 4/6 para 5/6. Em uma inicial, uma página com título e fundamentação continuou como menção. Outra página da mesma inicial foi reconhecida como pedido. A ausência de pedido e a oposição explícita foram avaliadas separadamente. A v6 marcou três páginas do agravo como pedido, mas duas descreviam o histórico e um precedente. A v6.1 encontrou as duas páginas de referência e eliminou as duas atribuições indevidas. Nas cinco oposições, preservou a referência à cautelar como contexto na página da conclusão ou da fundamentação pertinente.

O gabarito exploratório esperava alerta para uma recomendação institucional favorável. O leitor a manteve sem prioridade máxima e a v6.1 registrou o trecho como menção. Uma recomendação não equivale a pedido da parte. Mantivemos a divergência original. Os 13 casos exigiram revisão humana e nenhum tinha valor da causa declarado para testar extração numérica.

**Alcance.** A repetição após ajuste é regressão. A amostra é dirigida, pequena e inclui peças fora do escopo usual. Os 65 documentos anteriores mantiveram 65 prioridades e 64 resultados conjuntos corretos. Em dados sintéticos, 20/20 originais e 34/36 no estresse. Os [testes de contraste](../ui/evidence.test.mjs) incluem negações explícitas. Regras locais ainda podem perder mudanças de interlocutor, negativas distantes e citações sem marcadores. Nenhum PDF real foi enviado ao serviço ativo ou incluído no repositório.

**English.** The frozen v6 run used 13 previously unseen public PDFs, with two submissions from one proceeding. The targeted sample is not representative. For three positive filings, request-page coverage rose from 4/6 to 5/6. One heading and its supporting argument were still labeled as mentions. On appeal, v6 identified the correct priority but incorrectly attributed two passages to the current request. The v6.1 replay recovered both reference pages and removed both incorrect attributions. An institutional opinion favoring interim relief remained below the exploratory alert target. All 13 required review and none supplied a numeric claim value. The replay measures regression, not independent performance. Only aggregate findings are published.

## Regressão da v6 · 22/12/2026

O teste reutilizou quatro conjuntos conhecidos, com 65 arquivos distintos e 1.798 páginas. Em cada grupo mantivemos o gabarito de referência vigente antes da v6, incluindo a correção documentada para o grupo de oito. Os dados reais e os gabaritos individuais permanecem privados.

| Conjunto / Set | Prioridade / Priority | Valor ou abstenção / Amount or expected blank | Ambos / Both |
|---|---:|---:|---:|
| Inicial | 32/32 | 32/32 | 32/32 |
| Segunda amostra | 14/14 | 13/14 | 13/14 |
| Oito adicionais | 8/8 | 8/8 | 8/8 |
| Últimos três portais | 11/11 | 11/11 | 11/11 |
| Total | 65/65 | 64/65 | 64/65 |

A v6 recuperou os dois pedidos urgentes e o valor omitido no grupo de onze. O leitor reconhece a abreviação antes de Juízo, pedidos em alíneas após referências legais e dois-pontos após o símbolo monetário. Nos 65 arquivos, detectou 55 pedidos, preservou dez negativos, preencheu 60 dos 61 valores numéricos nas páginas esperadas e manteve quatro abstenções previstas. Uma capa sem camada de texto continuou bloqueando o preenchimento. A leitura direta e a fila local isolada concordaram em prioridade, valor, alerta e páginas das evidências. Não usamos o n8n com documentos reais.

Estas peças orientaram mudanças no leitor. O resultado não estima a precisão em documentos inéditos. Uma pontuação correta nos dois campos também não prova que todos os trechos foram classificados corretamente. O histórico fica separado por versão do leitor e arquivo.

**English** · This regression run covered 65 known filings and 1,798 pages. All priorities matched, including ten negatives. The reader recovered 60 of 61 expected numeric amounts on the reference pages and correctly left four fields blank. One unreadable cover still blocked a required amount. The release has yet to be evaluated on unseen filings. Earlier results below refer to their respective frozen versions.

## Validação da v5 publicada · 22/12/2026

[Versão congelada 1452597](https://github.com/mbpaschoal/legal-workflow-automation/tree/1452597) · 11 peças públicas em português, 267 páginas. Os arquivos foram selecionados nos portais do MPDFT, MPGO e MPPI. O portal que publica uma peça pode ser diferente do órgão que a redigiu. Não verificamos protocolo judicial. O conjunto inclui uma peça com campos do paciente em branco. Não há PDFs reais neste repositório.

| Indicador / Metric | Resultado / Result |
|---|---:|
| Pedidos urgentes detectados / Urgent requests detected | 7/9 |
| Falsos alertas / False alarms | 0/2 |
| Prioridade correta / Correct priority | 9/11 |
| Valores numéricos recuperados na página certa / Numeric amounts on the correct page | 9/10 |
| Abstenção prevista por ausência de declaração / Expected abstention | 1/1 |
| Ambos os campos corretos / Both fields matched | 9/11 |
| Casos sinalizados para revisão / Cases flagged | 5/11 |

O gabarito foi registrado antes da execução com conferência de pedidos, algarismos e extenso. A seleção excluiu URLs e hashes já registrados. A leitura direta e a fila em SQLite temporário coincidiram nos campos, alertas e páginas de evidência. A segunda passagem pelos arquivos não criou duplicatas. Não usamos o n8n com documentos reais.

As duas urgências perdidas foram encaminhadas à fila comum com aviso de revisão. Em uma, a abreviação antes de “Juízo” separou o verbo do pedido. Na outra, o pedido veio em alínea após referências legais. Esta última peça também tinha dois-pontos após o símbolo monetário e o valor ficou em aberto. Sem a peça com campos em branco, seriam 9/10 acertos conjuntos e 7/8 urgências detectadas. Mantivemos a amostra original.

Oito peças vieram do mesmo portal. Os únicos dois negativos também vieram dele. A amostra dirigida e a falta de uma segunda rotulagem jurídica independente limitam a generalização. A versão medida permaneceu inalterada. Estes casos agora servem para regressão.

**English** · The frozen release was evaluated on 11 previously unseen public pleadings from three institutional portals. References were recorded before running the reader. Direct extraction and isolated queue ingestion agreed. Both missed urgent requests received review flags but stayed in the ordinary queue. One of those filings had blank patient fields and unusual currency punctuation. Only two documents lacked a current urgent request. These results do not establish production accuracy.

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
