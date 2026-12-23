# v10.2 · Conferência de carimbos e linhas

[English](#english) · [Contagens](results.json) · [Método](score.py) · [Créditos](../../CREDITS.md)

Na página digitalizada, abra **Selecionar recorte para OCR**. Arraste sobre uma linha ou preencha os quatro campos percentuais. Inclua os acentos, deixe uma pequena margem e leia o recorte. Compare cada alternativa com a imagem. Em uma das datas, o contraste trocou o mês. O recorte é temporário e não altera a análise, os alertas da página ou a aprovação.

## Cobertura observada

Uma correspondência significa que o alvo aparece em pelo menos uma alternativa. A coluna página considera as três leituras da v10.1, que permaneceram idênticas na v10.2. Recorte inclui a ampliação e, quando disponível, a variante com contraste. A união conta cada alvo uma vez. Resultados iguais no Chromium e no WebKit, sem somar navegadores.

| Conjunto / Sample | Página / Page | Recorte / Crop | União / Either |
|---|---:|---:|---:|
| Falhas anteriores / Previous misses | 0/4 | 3/4 | 3/4 |
| Controle corrigido / Corrected label | 1/1 | 1/1 | 1/1 |
| Duas defesas padrão / Two standard defenses | 10/10 | 8/10 | 10/10 |
| Fragmento bancário / Banking fragment | 3/4 | 2/4 | 4/4 |
| Carimbo adicional / Additional stamp | 1/1 | 1/1 | 1/1 |
| Reserva final / Final holdout | 4/8 | 4/8 | 5/8 |
| Datas sintéticas / Synthetic dates | 8/8 | 8/8 | 8/8 |

Amostramos 17 páginas de 11 arquivos reais, sem degradação artificial. Quatro arquivos voltaram da v10.1. Recuperamos uma data e dois textos. A grafia com trema continuou falhando. A referência equivocada do controle foi corrigida antes da contagem. Duas contestações padrão do INSS serviram para ajustar a preservação dos tons claros. O fragmento bancário pode ter relação com uma peça anterior e ficou separado. Outro carimbo não tinha leitura visual segura e ficou fora das 28 referências pontuadas.

A reserva final contém quatro páginas de duas iniciais constitucionais distintas, sem ajuste posterior. A data foi recuperada. Três textos ainda divergiram, incluindo trema e erros de letras e pontuação. As regiões foram indicadas visualmente antes da medição. Não há localização automática de carimbos. Não encontramos iniciais bancárias individuais digitalizadas com procedência e anonimização suficientes. Defesas padronizadas também não representam contestações individualizadas. Esta avaliação não estima a precisão geral do OCR.

## English

On the scanned page, choose **Select area for OCR**. Drag over a line or enter percentages, leaving room for accents. Compare the temporary results with the image. Extra contrast changed the month in one stamp. The crop never changes the case analysis, page alerts or approval.

The table counts a target once if any reading contains it. All three page readings matched v10.1 byte for byte. The crop may offer two alternatives. Both browsers returned the same counts. The 17 sampled pages came from 11 real files, including four revisited files. One ambiguous stamp was excluded from the 28 scored targets. A corrected reference contributed no gain. Two standard social security defenses informed tuning. A potentially related banking fragment was counted separately. On the four untouched pages of two constitutional complaints, the crop recovered a date while three text spans still failed. No suitably anonymized individual banking complaint was available. Standard defenses cannot establish performance on personalized answers. These results measure assisted coverage on visually selected areas, not automatic accuracy.

## Reprodução / Reproduction

Use a local production build, Playwright with Chromium and WebKit, Pillow and ReportLab. Run from this directory with a fresh temporary folder. The browser test uses a synthetic amount. The generator separately writes eight degraded date images in PDFs and two blank controls. Neither blank crop produced a date pattern. Synthetic page and crop readings use the same v10.2 build.

    work=$(mktemp -d)
    python3 ../v100/scanner.py "$work/control.pdf"
    node region.cjs http://127.0.0.1:5173/ "$work/control.pdf"
    python3 stamps.py "$work/stamps"
    python3 -m unittest discover

For a private paired run, use `python3 score.py refs.json baseline.jsonl candidate.jsonl`. Each reference has file, sha256, page, group, kind and target. Each observation has file, pages (one physical page number), first, second and smooth strings. Candidate crops contain target, text and contrast strings. Use an empty string for an absent alternative. The scorer checks supplied digests for reuse. Verify files separately. Matching uses NFC, case folding, collapsed whitespace, literal punctuation and digit boundaries. The real documents, coordinates, labels and transcripts are excluded from distribution. The aggregate cannot reconstruct the private run.
