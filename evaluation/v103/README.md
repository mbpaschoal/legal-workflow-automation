# v10.3 · Datas, grafia e pontuação

[English](#english) · [Resultados por navegador](results.json) · [Contagem](score.py) · [Créditos](../../CREDITS.md)

No OCR da página, selecione uma linha, incluindo acentos e sinais. Use **Ler recorte**. Se uma letra ou vírgula encostar na borda, clique em **Ampliar laterais**, confira a nova seleção e leia novamente. O botão acrescenta até um ponto percentual da largura da página a cada lado. A seleção anterior e o seu texto saem da tela.

**Confira cada data na imagem.** Em uma digitalização, as leituras anteriores trocaram o último dígito do ano. Outra escala recuperou o dígito e o aplicativo sinalizou a divergência. A leitura errada permanece visível para comparação. O aviso compara padrões numéricos e datas por extenso em português entre textos não vazios. Duas leituras podem repetir o mesmo erro ou perder todos os separadores. A ausência de aviso não confirma uma data.

## Avaliação

A coluna anterior usa os dois resultados do recorte v10.2. A seguinte inclui a escala alternativa da v10.3 na mesma seleção. A última conta a presença do alvo em qualquer tentativa, inclusive após ampliação solicitada. Cada alvo conta uma vez. As leituras da página inteira ficam fora desta métrica.

| Amostra / Sample | v10.2 | v10.3 mesma área / same crop | Com nova seleção / either crop |
|---|---:|---:|---:|
| Ajuste / Development · Chromium | 28/32 | 31/32 | 32/32 |
| Ajuste / Development · WebKit | 27/32 | 30/32 | 32/32 |
| Primeira reserva reutilizada / Retest · ambos / both | 23/24 | 24/24 | 24/24 |
| Reserva final · inicial coletiva bancária / Bank complaint | 8/8 | 8/8 | 8/8 |
| Reserva final · contestação padrão / Standard defense | 7/8 | 8/8 | 8/8 |
| Controle separado · página com texto / Text control | 4/4 | 4/4 | 4/4 |

Foram 18 páginas digitalizadas selecionadas de 11 arquivos institucionais, cinco iniciais coletivas bancárias e seis contestações, entre elas quatro defesas padrão e duas fotografadas. Há sombras, inclinação e imagens de resolução desigual. Uma 19ª página de outro arquivo com texto selecionável serviu de controle separado. Isolamos páginas sem dados de clientes e comparamos os pixels renderizados com os originais. Dois PDFs fotográficos completos excediam 10 MiB. A avaliação não testa a importação integral desses arquivos.

A primeira reserva passou a fazer parte do ajuste após um erro de ano. A última usa duas peças distintas, com quatro páginas e 16 alvos definidos visualmente antes do teste. Há sobreposição institucional e de modelos. Uma data de legislação reaparece com pontuação. Não houve teste de iniciais bancárias individuais. Os documentos e os rótulos reais não são distribuídos.

Somando ajuste e reavaliações, nos 72 alvos digitalizados a cobertura assistida foi de 26/26 em grafia, 35/35 em pontuação e 11/11 em datas. Na v10.2 houve 24, 33 e 9 correspondências no Chromium e 24, 32 e 9 no WebKit. As categorias são exclusivas por alvo e um trecho de pontuação pode conter acentos. A área ampliada sozinha perderia três alvos já encontrados. A medida depende da escolha humana e não estima a exatidão automática. O controle sintético manteve oito datas de oito, seis avisos de divergência e nenhum texto nos dois recortes vazios.

## English

Choose **Read crop** to compare literal alternatives. If a mark is clipped, use **Widen crop**, inspect the selection and read again. Changing the box clears the previous display. Date conflicts require visual review. Identical readings can share a wrong year. No alternative changes the analysis or approval.

The table measures whether at least one crop reading contains a preselected target. Full-page OCR is excluded. The first holdout informed a subsequent fix and is listed as a retest. The final untouched sample covered four pages from two new files. The bank complaint stayed at 8/8 and the standard defense improved from 7/8 to 8/8 in both engines. Templates and institutional sources overlap. One statutory date recurs. Individual banking complaints were not evaluated. Across all 18 scanned pages from 11 files, including tuning, assisted coverage reached 72/72. This is not an estimate of automatic transcription accuracy. The separate text control covers one additional page. We isolated original pages and checked rendered pixel equality. Two complete photo PDFs exceeded the app's import limit.

## Reprodução / Reproduction

From this directory with Playwright, Chromium, WebKit, the v10.2 test prerequisites and a local production build, run the following commands.

    work=$(mktemp -d)
    python3 ../v100/scanner.py "$work/control.pdf"
    node ../v102/region.cjs http://127.0.0.1:5173/ "$work/control.pdf"
    node alerts.cjs http://127.0.0.1:5173/ "$work/control.pdf"
    python3 -m unittest discover

The first browser suite uses the real engine. The second supplies synthetic worker responses to isolate alert, focus, failure and discard behavior. Separate synthetic date controls use [stamps.py](../v102/stamps.py). For private paired measurements run `python3 score.py refs.json baseline.jsonl candidate.jsonl` in the same frozen order. Each reference contains id (page key), kind and target. Each observation includes id, kind, texts (three strings, empty when absent) and alert. Include wide.texts after a nonempty candidate. The scorer checks the two prior readings for drift, uses NFC, case folding, collapsed spaces and word boundaries, and retains diacritics and punctuation. Source hashes, order and region coordinates must be verified separately. Public aggregates cannot recreate the private run.
