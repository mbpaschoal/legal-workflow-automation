# LegalFlow AI v9.1 · Validação dos três fluxos / Workflow evaluation

[Português](#português) · [English](#english) · [Testes sintéticos / Synthetic tests](context.test.mjs) · [Créditos / Credits](../../CREDITS.md)

[Exemplo sintético no desktop](synthetic-chromium.png) · [Synthetic mobile example](synthetic-webkit.png)

## Português

Em 22/12/2026, comparamos a [v9](https://github.com/mbpaschoal/legal-workflow-automation/tree/c577b6a) com a v9.1 em 32 peças públicas brasileiras, 1.108 páginas, e quatro controles judiciais com outras 33 páginas. A posição da equipe e a origem adversa foram fornecidas pelo teste. O acerto exige identificar a peça e abrir o roteiro correspondente com esse contexto. Uma abstenção conta como falha de cobertura.

| Fluxo | v9 | v9.1 após ajustes | Páginas |
|---|---:|---:|---:|
| Inicial para preparar contestação | 0/11 | 11/11 | 371 |
| Das iniciais acima, bancárias | 0/5 | 5/5 | 158 |
| Contestação para avaliar réplica | 1/10 | 9/10 | 423 |
| Apelação para preparar contrarrazões | 3/11 | 11/11 | 314 |
| Total, sem duplicar o subconjunto bancário | 4/32 | 31/32 | 1.108 |

**Precisão entre classificações emitidas** de 4/4 para 31/31. A cobertura correta passou de 12,5% a 96,9%. As duas versões evitaram sugerir os três fluxos nos quatro controles. A v9.1 se absteve em uma contestação com capa processual seguida de página sem texto extraível. A equipe deve consultar o original, avaliar o OCR e confirmar manualmente a peça. A classe da capa sozinha não determina o documento.

### O que era inédito quando foi medido?

| Rodada | v9 | Primeira avaliação da versão em desenvolvimento | Reteste final |
|---|---:|---:|---:|
| Ajuste inicial | 2/16 | 16/16 após ajuste | 16/16 |
| Reserva separada antes do ajuste | 2/9 | 7/9 | 8/9 |
| Lote adicional, depois da primeira correção da reserva | 0/7 | 3/7 | 7/7 |

Os dois lotes novos somaram **10/16 na primeira passagem**, em versões intermediárias diferentes. A leitura inicial da reserva revelou uma inicial cuja apresentação se estendia até a segunda página. O lote adicional revelou um erro ortográfico repetido em três iniciais e um título de defesa após uma capa. Preservamos o texto original mesmo quando havia erro. O reteste de 31/32 inclui documentos usados para ajustar o código. Nenhum conjunto independente permaneceu reservado para a versão final.

### Valores, pedidos e fontes

- Nas cinco iniciais bancárias, as duas versões acertaram o valor da causa com página e a presença ou ausência de pedido urgente (quatro positivos, um negativo). São ações coletivas. A amostra não representa a diversidade de ações individuais de clientes bancários.
- O mapa exibia só os primeiros trechos. Agora reserva espaço para pedidos mais próximos do fim da peça. Ao menos um trecho de pedidos coincidiu com uma página de pedidos finais previamente marcada em 11/32 peças antes e 32/32 depois. Essa medida de localização não avalia a interpretação ou a recuperação de todos os pedidos.
- Verificamos por comparação literal os 602 trechos finais do mapa nas páginas de origem, incluindo controles. Isso não valida o mérito nem a atribuição de cada trecho.
- A identificação usa títulos, expressões de apresentação da peça e, em certas capas ou endereçamentos longos, a segunda página. A regra financeira e o histórico do leitor pdf:v8.2 permanecem separados.

### Método e limites

Amostra de conveniência de publicações institucionais, repositórios de litígios e associações. O controle de novidade comparou URLs e impressões digitais com os registros disponíveis. Não é possível excluir versões diferentes do mesmo processo em todo o histórico. Descartamos duplicatas identificadas, modelos e materiais sem referência verificável. Em um dossiê com várias peças, avaliamos somente as 38 páginas da inicial, preservando a numeração. As demais peças selecionadas foram lidas na íntegra.

Codex marcou tipos, páginas-alvo e o subconjunto bancário em leitura separada com pypdf antes da execução de cada lote. Não houve dupla anotação jurídica humana. PDF.js leu o texto no Node com as funções de [blocos](../../ui/pageText.ts), [perfil](../../ui/documentProfile.ts), [mapa](../../ui/brief.ts) e [roteamento](../../ui/workflow.ts). Os resultados inicial e final se repetiram em uma segunda execução. Os testes no navegador usaram dados sintéticos. Os arquivos reais e transcrições foram descartados. Os agregados permitem conferir a aritmética, sem reconstruir o corpus.

Para reproduzir os controles públicos com Node 24, execute `node --test ui/*.test.mjs evaluation/*/*.test.mjs`. O conjunto cobre também classe processual isolada, decisão que relata a demanda, citação, contrarrazões e mudança da parte representada.

## English

We evaluated 32 previously unseen Brazilian filings (1,108 pages) and four judicial controls (33 pages). The test supplied the client role and opposing source. Correct routing rose from 4/32 to 31/32 on replay. The final run identified 11/11 complaints, including five banking cases, 9/10 defenses and 11/11 civil appeals. All 31 emitted workflow classifications were correct. Both versions avoided routing the four controls. A defense with no extractable text after the cover required manual review.

The initial development set contained 16 filings. First-pass scores on two further batches were **7/9 and 3/7**, using successive intermediate builds. The final score includes tuning on those batches. It is a regression result, not an independent estimate of production accuracy. The five banking complaints were collective actions. Both versions matched the claim amount, its page and urgency status on those five. Closing request page coverage rose from 11/32 to 32/32. Literal page checks covered 602 final excerpts including controls. Neither check establishes legal meaning or completeness.

Codex labeled this convenience sample separately before each run, without independent human legal annotation. We compared available source records and file fingerprints, retaining a 38-page complaint from one larger bundle. Historical case overlap across different files remains possible. The real-document evaluation used local PDF.js text extraction and the same TypeScript logic as the app. Both baseline and final results repeated. Real files and text were discarded. Only synthetic checks can be reproduced publicly.
