# v11 · Acessibilidade e operação / Accessibility and operations

[Hipóteses e alternativas / Operating hypotheses](../../docs/operations.md) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Créditos / Credits](../../CREDITS.md)

Com o build estático e exemplos fictícios em localhost, execute a partir da raiz usando Playwright 1.62.1. / Serve the static build and synthetic examples on loopback and run with Playwright 1.62.1. Replace the URL with your build.

    node evaluation/v11/contrast.cjs http://127.0.0.1:19711/build11/dist/
    node evaluation/v11/access.cjs http://127.0.0.1:19711/build11/dist/
    node evaluation/intro.cjs http://127.0.0.1:19711/build11/dist/

### Razão de contraste / Contrast ratio

Sondas de estilo calculado em Chromium e WebKit sobre o fundo Onda. São medições de elementos específicos. O contorno da busca também foi comparado com o fundo marfim externo. O mínimo de referência é 3 para limites de controles e 4,5 para texto normal. Elementos inativos estão isentos por não operarem naquele estado. Mesmo assim, foi aumentada a opacidade. Os marcadores coloridos da fila são complementares a rótulos textuais.

| Amostra / Probe | Base 8014d4a | v11 |
|---|---:|---:|
| Corpo / Body | 14.87 | 14.87 |
| Texto secundário / Secondary | 6.43 | 6.43 |
| Campo de busca / Search border | 1.71 | 6.43 |
| Foco no logotipo / Brand focus | 4.94 | 4.94 |
| Aviso / Warning | 12.38 | 12.38 |
| Erro / Error | 12.38 | 12.38 |
| Inativo claro / Disabled light | 5.42 | 8.29 |
| Inativo escuro / Disabled dark | 3.63 | 6.17 |

The probes measure selected computed colors against their surrounding backgrounds. Reference thresholds are 3 for essential component boundaries and 4.5 for normal text. Inactive controls are exempt and measured for legibility. Colored status dots supplement text. Keyboard and accessibility tree checks do not establish actual speech output, usability or conformance.

Limite da prova assistiva — verificar árvore, idioma, foco, diálogos e região de status permite avaliar o que o navegador expõe. Não houve sessão humana com leitor de tela nem certificação de conformidade.

| Foco e dica / Focus and hint | Base | v11 |
|---|---:|---:|
| Cancelar no fundo escuro / Cancel | 3.01 | 12.38 |
| Ação no painel / Decision | 9.46 | 9.46 |
| Dica da busca / Placeholder · Chromium | 4.61 | 6.96 |
| Dica da busca / Placeholder · WebKit | 2.35 | 6.96 |

Na base e no primeiro candidato, Escape fechava a página sem devolver o foco ao trecho em 8/8 percursos. Na base o Chromium também perdia o foco ao falhar o carregamento do exemplo em 4/4. A nova série guarda o acionador ao abrir o diálogo e devolve o foco ao fechar. O controle de histórico verifica se as operações na série nova deixam a chave anterior intacta. O aplicativo anterior utilizava somente a chave original.

The original and first candidate lost the source button after Escape in all eight runs. The original also lost focus after a failed sample load in all four Chromium runs. The new series records the opener and restores focus on close. The isolated sessions also test history key separation.

**Reteste / Retest.** 8/8 percursos em Chromium e WebKit × PT e EN × 320 e 1280 px, repetidos pelo coordenador. Falha HTTP 503 deliberada, nova tentativa pelo teclado, evidência na página 2, Escape, encaminhamento manual, histórico após recarregar, zero escritas na chave antiga. WebKit no macOS usa Option+Tab. Um candidato intermediário passou 7/8 e perdeu o foco após o erro. A correção usa o efeito de layout após reativar o botão. Os dez exemplos passaram em ambos os idiomas.

All eight keyboard journeys passed after a layout effect replaced an unreliable animation-frame retry. Each session recovered from an injected 503, inspected page 2, returned via Escape, recorded one referral and reloaded without writing to the historical key. All ten samples opened in both languages.
