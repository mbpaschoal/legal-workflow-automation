# OCR de valores monetários · v9.4

[English](#english) · [Protocolo](PROTOCOL.md) · [Resultados por perfil](results.json) · [Créditos](../../CREDITS.md)

Na página 27 do quarto caso reservado da v9.3, o OCR trocava R$ 24.106,57 por R$ 24.105,57 na segunda leitura. A diferença de um real passava pela validação de formato. Ao corrigir a inclinação, o leitor agora combina quatro pixels vizinhos. A primeira leitura continua disponível para comparação.

Ao detectar uma sequência como R$ 4,717,25 na primeira leitura, a segunda usa 60% das dimensões se os dois lados da imagem tiverem ao menos 1.600 pixels. O programa volta a ler a imagem sem substituir vírgulas, pontos ou dígitos na transcrição. A redução pode perder detalhes. O revisor deve conferir o original mesmo se as duas leituras concordarem. Não há escolha ou aprovação automática.

## Evidência

Acertos exatos na segunda leitura. Cada linha compara os mesmos PDFs. Os quatro controles de cada lote novo não entram no denominador monetário.

| Amostra | Navegador | Antes | Depois |
|---|---|---:|---:|
| Inclinadas da v9.3 | Chromium e WebKit, cada | 13/14 | 14/14 |
| Limpas e com rodapé da v9.3 | Chromium | 28/28 | 28/28 |
| Reserva inicial, apenas interpolação | Chromium | 19/20 | 19/20 |
| Reteste da reserva após ajuste de escala | Chromium | 19/20 | 20/20 |
| Reserva final com sombras | Chromium | 20/20 | 20/20 |
| Reserva final com sombras | WebKit | 19/20 | 19/20 |
| Reserva final inclinada | Chromium e WebKit, cada | 18/20 | 20/20 |

Nas duas reservas finais, o Chromium passou de 38/40 para 40/40 e o WebKit de 37/40 para 39/40. Ambos recuperaram duas quantias que não tinham leitura válida. Nenhum dos oito controles finais gerou um valor BRL válido em nenhuma versão. A primeira transcrição permaneceu idêntica entre versões. A redução de escala foi acionada em uma página da reserva inicial e em nenhuma das duas finais. O ganho externo observado é da correção de inclinação. A eficácia da redução em novos casos permanece em aberto.

No WebKit sob sombra, R$ 61.380,17 apareceu como R$ 613580,17 na segunda leitura. A primeira estava correta. O sistema passou a avisar sobre essa divergência. O erro de transcrição persiste.

A versão de partida é a [v9.3](https://github.com/mbpaschoal/legal-workflow-automation/commit/b0e1b0f). A primeira reserva revelou a necessidade de variar a escala. Por isso, seu reteste conta como regressão. As duas reservas finais foram criadas por agentes de QA distintos, sem acesso às saídas. Os geradores compartilham convenções de criação e a amostra inclinada reutiliza a função de digitalização do primeiro lote. Todos os documentos são sintéticos. Não há estimativa de precisão em autos reais.

O navegador oferece uma segunda transcrição para conferência. A comparação também sinaliza dois valores diferentes mesmo quando o OCR muda ligeiramente o rótulo. O aviso adicional exige um único campo monetário em cada leitura, com rótulos de mesmo comprimento, pelo menos duas palavras de quatro letras ou mais e até dois caracteres diferentes. A regra foi adicionada após um erro observado no WebKit e validada no mesmo exemplo. O módulo de reconhecimento permaneceu idêntico.

## Reprodução

Use cada versão compilada em um servidor de loopback com os ativos locais do OCR. Na raiz da versão atual, use Node 24 e Playwright com Chromium e WebKit, Python 3.12, ReportLab, Pillow e pypdfium2. Os comandos abaixo comparam a versão de partida na porta 18940 e a versão final na 18943. Use apenas PDFs fictícios. A saída local do navegador inclui transcrições sintéticas.

```sh
set -e
work=$(mktemp -d)
for batch in blind shadows tilted
do
  python3 evaluation/v94/$batch.py "$work/$batch"
  for engine in chromium webkit
  do
    for port in 18940 18943
    do
      node evaluation/v94/read.cjs "$work/$batch" "$port" blind "$engine" > "$work/$batch-$engine-$port.jsonl"
    done
    python3 evaluation/v94/compare.py "$work/$batch/gold.json" "$work/$batch-$engine-18940.jsonl" "$work/$batch-$engine-18943.jsonl"
  done
done
for suite in gold holdout reserve
do
  python3 evaluation/v93/generate.py "$work/$suite" "$suite"
done
node evaluation/v94/read.cjs "$work" 18943 skew chromium > "$work/final.jsonl"
python3 -m unittest discover -s evaluation/v94
node --test ui/alternate.test.mjs ui/ocrChecks.test.mjs
```

Os tempos incluem renderização final e espera do navegador, com execuções concorrentes. São observações locais. A pontuação exige um único valor BRL válido na página correta, com sinal e centavos exatos. Um valor extra também é erro. As verificações de data e da palavra “não” são literais. Os PDFs têm quantias positivas e os testes unitários cobrem sinais. O gabarito nunca é fornecido ao OCR.

## English

Two image-processing changes target monetary errors in the second OCR pass. Bilinear deskewing recovered the one-real discrepancy on page 27. A smaller image is tried on the second pass when the first transcript contains repeated decimal commas in a BRL amount. Neither transcript updates the queue. Review the page even if the readings agree. All fixtures are synthetic. The first holdout was reused for tuning and is reported separately from the final batches.

On 40 new monetary fields the second pass improved from 38 to 40 exact matches in Chromium and from 37 to 39 in WebKit. No valid BRL amounts appeared on the eight final negative controls. The new batches did not trigger the scale fallback. One WebKit misreading remains flagged for review.
