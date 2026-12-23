# Auditoria 10.4 · Exatidão numérica no OCR da v10.3

[English](#english) · [Medições](results.json) · [Código de avaliação](score.py) · [Créditos](../../CREDITS.md)

**Amostra exclusivamente sintética.** Nenhuma inicial bancária individual real foi validada neste ensaio. A aplicação continua na [v10.3](https://github.com/mbpaschoal/legal-workflow-automation/commit/6e9ecb3). A mudança está no teste.

A v10.3 mede se um trecho está presente. Para um campo numérico isolado isso é insuficiente. Por exemplo, o código fictício `0123` pode aparecer dentro de `1,0123` ou junto de outro código em `0123 999`. O novo avaliador exige igualdade do campo inteiro após NFC e remoção de espaços externos. Preserva zeros, sinais, pontuação e espaços internos. Um erro de leitura não equivale a uma omissão. Uma sequência numérica adicional também é registrada separadamente.

| Lote / Set | Primeira leitura / First | Alguma alternativa do recorte / Any | Recorte ampliado / Wider | União / Either |
|---|---:|---:|---:|---:|
| 1 | 11/12 | 12/12 | 12/12 | 12/12 |
| 2 | 9/12 | 11/12 | 11/12 | 11/12 |
| 3 | 10/12 | 12/12 | 12/12 | 12/12 |
| Total | 30/36 | 35/36 | 35/36 | 35/36 |

A tabela vale separadamente para Chromium e WebKit. Cada lote contém quatro datas, quatro valores e quatro códigos, além de dois controles vazios sem texto reconhecido. A primeira leitura é a saída principal, mesmo quando vazia. Há até duas alternativas. Uma leitura exata apareceu junto de outra incorreta em 14 campos no Chromium e 15 no WebKit no recorte inicial. Um código do segundo lote não foi recuperado. Ampliar as laterais não aumentou a cobertura. Os lotes compartilham o gerador e o desenho. O terceiro usa valores novos. Não inferimos precisão em documentos de clientes.

## English

This is a synthetic evaluation of the unchanged v10.3 browser application. No real individual banking complaint was evaluated. The test requires whole-field equality after NFC and outer trimming. It distinguishes first-pass accuracy from the availability of an exact option. In each browser 30/36 first readings matched and 35/36 fields had an exact option. A wrong alternative accompanied a correct reading in 14 fields in Chromium and 15 in WebKit. One code was missed in both crop sizes. All six empty controls remained empty. The three sets use different values and the same generator. The results do not establish accuracy on real scans.

## Reprodução / Reproduction

Use a trusted local build of the [tested version](https://github.com/mbpaschoal/legal-workflow-automation/commit/6e9ecb3) serving the demo and OCR assets on 127.0.0.1. From this directory, use Python 3.12 or later with Pillow 13.0.0 and ReportLab 4.4.10, and Node with Playwright 1.62.1 and both browsers. Replace 19501 with the local port.

    python3 -B -m unittest discover
    python3 -B run.py 19501

The generator draws isolated fields with blur, skew, variable background, JPEG compression and a number outside the crop. The runner creates temporary PDFs from scratch, opens each in a fresh context, blocks unexpected requests and WebSockets and compares storage before input, after closing and after reload. It prints aggregate counts only. A single explicit widening is tested after a nonempty reading. OCR output is never used to change the reference. Use only generated test data in this harness.
