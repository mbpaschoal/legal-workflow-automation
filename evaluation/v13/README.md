# v13 · Conferir códigos / Check mixed codes

Em uma página digitalizada, abra a área de recorte e marque **Conferir código com letras e números**. Selecione um único campo e leia. As posições começam em 1 na esquerda. Uma divergência de comprimento pode deslocar todas as posições seguintes. Compare a imagem com cada saída. Uma concordância pode repetir o mesmo erro. Escape fecha primeiro o recorte e depois a página. A seleção é temporária.

On a scanned page, open the crop tool, enable **Check a code with letters and numbers** and read one field. The tool highlights possible substitutions and differences. It never chooses an identifier. Request a clearer source if the image is ambiguous. Empty, short and malformed fields also require review.

## Ensaio / Benchmark

[Reserva sintética](reserve.py) SHA-256 `e12c9ecb91a2dd3d6d2c18609d998b7dd2e6a1f6a3f314643c9cc949aeebe0d9`. Dois leiautes inéditos com 12 códigos mistos, seis numéricos e dois vazios. Quatro campos mistos conhecidos separados como regressão. O método simples usa só a leitura padrão. As demais opções são comparadas literalmente, com normalização NFC e remoção de espaços externos. O ensaio pareia os canais antes e depois. Uma alternativa certa pode coexistir com uma errada. O recorte ampliado é uma segunda tentativa no mesmo campo.

Serve two local static builds with demo API under build12f/dist/ and build13a/dist/ on loopback port 19711. Use the v12 commit c31fe80 and this version. From the repository root with Node 24, Playwright, Python, Pillow and ReportLab as in v12, run

    python3 -B -m evaluation.v13.run 19711 build12f build13a > /tmp/lf13-comparison.json
    python3 -B -m evaluation.v13.monitor /tmp/lf13-comparison.json
    python3 -B -m unittest evaluation.v13.test_score evaluation.v13.test_monitor
    node evaluation/v13/mode.cjs http://127.0.0.1:19711/build13a/dist/

[Monitor](monitor.py) · Cada motor, grupo e tipo é avaliado separadamente. Queda na quantidade de campos exatos, aumento de erro, omissão ou preenchimento de vazio, perda do aviso ou erro sem aviso bloqueiam o candidato. Mudança de amostra exige outra comparação. A ausência de regressão encaminha o resultado a uma pessoa. A política vale para este ensaio offline, sem monitoramento de tráfego real.

The offline check rejects a worse stratum even if another improves. Missing or invalid counts invalidate the comparison. A pass requests human review. This is a warning policy test on synthetic material, with no measured human performance or production monitoring.

## Resultados / Results · 23/12/2026

[Agregados por leiaute, fase e motor](results.json). Primeira leitura da reserva. Colunas de exatidão iguais antes e depois. Cada linha de códigos exclui vazios.

| Motor / Engine | Tipo / Kind | Padrão exato / Standard | Alguma exata / Any | Certa e errada / Both | Erro sem alerta específico / Unflagged before → after |
|---|---|---:|---:|---:|---:|
| Chromium | Misto / Mixed | 1/12 | 1/12 | 1/12 | 3 → 0 |
| WebKit | Misto / Mixed | 0/12 | 0/12 | 0/12 | 4 → 0 |
| Chromium | Numérico / Numeric | 5/6 | 5/6 | 0/6 | 0 → 0 |
| WebKit | Numérico / Numeric | 4/6 | 5/6 | 1/6 | 0 → 0 |

Com o modo ativado, houve abstenção explícita nos 24 campos e nas 22 releituras por motor, inclusive nas leituras certas. Os dois vazios permaneceram vazios. Nenhuma omissão completa nos 18 preenchidos da reserva. Nos quatro controles mistos de regressão, nenhuma alternativa exata e três erros sem alerta específico por motor antes, zero sem alerta depois. A tela anterior já dava orientação genérica em certos casos. Sem melhora de reconhecimento. Rejeitamos o uso para preenchimento automático.

With mixed review enabled, the app abstained on every field, including correct ones. Zero unflagged errors reflects universal review, not improved OCR or selective detection. Each engine retained identical outputs across versions and no false fills on two blank controls. No exact match on the four known mixed controls. Human verification remains necessary. Eight keyboard journeys covered both languages and viewport widths of 320 and 1280 pixels.

The monitor expects the exact version labels, generator hashes, group sizes and phase coverage of this experiment. Its input is the trusted local runner output. It checks consistency, not authenticity. A missing warning or a reduced reread denominator previously escaped detection. Regression tests now exercise both conditions. Changing the benchmark requires a separate reference.
