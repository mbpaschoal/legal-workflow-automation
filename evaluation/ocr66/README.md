# LegalFlow AI v6.6 · Teste de OCR / OCR stress test

**12 documentos sintéticos inéditos, 72 PDFs, duas execuções idênticas.** A avaliação v6.6 mede o leitor publicado na [v6.5](../../docs/ocr.md). Não houve ajuste do motor. Use [o exemplo público](https://mbpaschoal.github.io/legal-workflow-automation/) em **Leitura de imagem** para entender o fluxo. O exemplo público ficou fora desta bateria.

## O que o OCR preservou

Cada linha da tabela cobre os mesmos 12 textos. Os denominadores das frases são 9 negativas e 3 afirmativas. Data, valor e conjunto têm denominador 12. O conjunto exige a frase, a linha de data e a linha de valor corretas no mesmo documento.

| Condição / Condition | Negativa / Negative | Afirmativa / Positive | Data / Date | Valor / Amount | Conjunto / Joint |
|---|---:|---:|---:|---:|---:|
| Limpa / Clean | 9 | 3 | 12 | 12 | 12 |
| Baixa resolução / Low resolution | 3 | 1 | 10 | 10 | 2 |
| Sombra / Shadow | 9 | 3 | 12 | 12 | 12 |
| Inclinação / Skew | 7 | 2 | 10 | 10 | 7 |
| Carimbo / Stamp | 6 | 3 | 9 | 6 | 0 |
| Combinada / Mixed | 1 | 0 | 3 | 3 | 0 |
| **Só degradadas / Degraded only** | **26/45** | **9/15** | **44/60** | **41/60** | **21/60** |

O [protocolo anterior à leitura](https://github.com/mbpaschoal/legal-workflow-automation/commit/4cc6645) exige uma ocorrência da linha completa, inclusive “Data”, “Valor”, R$, acentos e pontuação. Normaliza Unicode NFC, caixa e espaços na linha. Quebras, duplicatas da linha correta e texto adicional na mesma linha contam como falha. Não verifica toda a página nem exclui conteúdo contraditório em outra linha. A página 05 combinada não retornou texto e entrou como erro nos três campos.

## Risco na prática

- **Negativa.** Em 01 com carimbo, desapareceu “não concede” e sobrou um fragmento. Na condição de baixa resolução, todas as nove palavras indicadoras sobreviveram, mas só três frases negativas ficaram intactas. Um acento errado já reprova a frase. Não se pode inferir quantas decisões tiveram o sentido invertido.
- **Data.** Em 04 com baixa resolução, 24/04/2026 virou 24/04/2076. Em 12 inclinado, apareceu 45/01/2026. Só o segundo erro é óbvio ao validar o calendário.
- **Dinheiro.** Em 06 combinado, R$ 120.004,08 virou R$ 120.004,05. Em 10 com baixa resolução, R$ 2.468,57 virou R$ 2.458,57. Os resultados parecem plausíveis.

O [diagnóstico exploratório](diagnose.py) foi adicionado após observar os erros. Nas 60 imagens degradadas, a palavra indicadora esperada apareceu em 38/45 negativas. Nenhuma das nove palavras apareceu nos 15 controles afirmativos. Buscando apenas sequências no formato esperado, houve 44 datas e 44 quantias exatas, três datas e três quantias divergentes, 13 datas e 13 quantias sem correspondência de formato. Em três páginas com carimbo, o número estava correto e a linha ganhou caracteres extras. Esses indicadores não substituem a medida prévia.

## Desenho e limites

O [gabarito](gold.json) foi elaborado separadamente. 01 e 10 diferem por “não” na oração, com datas e quantias distintas. O [gerador](generate.py) usa uma página de 420 × 264 pontos por PDF, sem camada textual. A referência tem 216 dpi. A baixa resolução combina 72 dpi e desfoque gaussiano de raio 0,65. A sombra é uma faixa diagonal de 17°. As rotações são ±4° e ±7°. O carimbo “RECEBIDO” cruza a frase, a data, o valor ou fica ao lado do valor, três vezes por posição. A versão combinada aplica todos os defeitos. Posição e ângulo estão associados nessa versão. A amostra pequena, com uma fonte e um layout, não permite extrapolar para fotografias reais, nem atribuir o efeito combinado a uma causa.

Chrome 159.0.8154.113 executou o fluxo da interface local com arquivos idênticos nas duas rodadas. Cada PDF foi aberto isoladamente por recarga, com bloqueio de requisições externas e de métodos diferentes de GET. A aprovação estava desabilitada antes e após OCR, inclusive com valor manual. A transcrição não alimenta a fila. [Resultados sintéticos](observed.json) · [Hashes](manifest.json) · [Créditos](../../CREDITS.md).

## English

The v6.6 evaluation ran the unchanged v6.5 browser reader twice on 12 previously unseen synthetic texts in six paired conditions. Both runs returned identical transcripts. Only 21 of 60 degraded pages preserved the full statement, date line and amount line together. Strict scoring ignores case and repeated within-line whitespace, but retains accents, labels and punctuation. One mixed page was blank. A later diagnostic found the expected negative cue on 38/45 degraded negative pages. Cue survival does not establish meaning. A plausible amount changed from R$ 120.004,08 to R$ 120.004,05. Approval stayed blocked throughout. These are paired stress cases with one layout, not a real-world accuracy estimate.

## Reprodução · Reproduction

From this directory, use Python 3.12+ to score archived results. For a browser rerun use the versions in [credits](../../CREDITS.md), Chrome, Node and the v6.5 production build with synthetic API data in `../../ui/dist`. The runner refuses mismatched PDF hashes or a different app bundle. Rasterizer or platform differences can affect bytes. Keep any new baseline separate.

```sh
python3 -m unittest test_score.py
python3 score.py observed.json
python3 diagnose.py observed.json
# Optional browser run. Serve the build in another terminal.
# python3 -m http.server 18166 --bind 127.0.0.1 --directory ../../ui/dist
work=$(mktemp -d)
python3 generate.py "$work/pdfs"
cmp manifest.json "$work/pdfs/manifest.json" && node run.cjs "$work/pdfs" "$work/run.json"
python3 score.py "$work/run.json"
```
