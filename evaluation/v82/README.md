# LegalFlow AI v8.2 · Valores em revisão / Reviewing amounts

[Aplicativo / Demo](https://mbpaschoal.github.io/legal-workflow-automation/) · [Gabarito / Reference](../stress/gold.json) · [Resultados / Results](results.json) · [Regressão anterior / Earlier checks](../v81/README.md)

## Experimente

Baixe os dois PDFs fictícios abaixo e importe um por vez em **Abrir PDF**. Compare os trechos destacados com as páginas originais. A aprovação exige confirmar a conferência ou você pode encaminhar para análise.

| PDF | v8.1 | v8.2 | Evidência |
|---|---|---|---|
| [ST-27](../stress/pdfs/ST-27.pdf) | Em aberto | R$ 8.000,00 | [Página 1](ST-27-pt.png) com “oito mil reais” |
| [ST-33](../stress/pdfs/ST-33.pdf) | Em aberto | R$ 18.000,00 | [Página 1 e página 2](ST-33-en.png) com R$ 8.000,00 anteriores e retificação |

O leitor reconhece declarações diretas por extenso em português brasileiro, de um real a 999.999 reais e 99 centavos, em um subconjunto de grafias. Trabalha com centavos inteiros. Para substituir um valor, exige uma única declaração numérica anterior e uma retificação explícita do mesmo campo que repita o valor anterior e indique o novo. A indicação de rejeição da retificação mantém o resultado em aberto. Os dois trechos ficam nas evidências da análise e no JSON exportado. A revisão da v8.1 permanece separada.

Na [bateria sintética conhecida](../stress/README.md), a combinação de prioridade e valor passou de 34/36 no commit 8c7038d para 36/36. Só ST-27 e ST-33 mudaram. O teste de navegador conferiu os 36 PDFs, a importação repetida, os avisos e a exportação. Os [36 testes específicos](amount.test.mjs) incluem os dois casos conhecidos e 34 controles de desenvolvimento, com negativas, citação de outra parte e fronteira entre páginas 25 e 26.

Esses resultados medem regressão. Outros formatos, documentos com várias peças, citações e erros de OCR podem produzir omissões ou atribuições incorretas. O servidor valida a estrutura recebida e a coerência da retificação. Ele não recebe o PDF da leitura manual nem repete a interpretação do extenso. As buscas por contestações integrais inéditas com pedido urgente próprio da defesa não confirmaram novos positivos elegíveis. Decisões que narram pedidos e simples revogações de liminares adversas ficaram fora dessa categoria. A sensibilidade nesse grupo permanece desconhecida.

## Try it

Open the synthetic PDFs above using **Open PDF**. ST-27 spells out BRL 8,000.00 on page 1. ST-33 corrects BRL 8,000.00 on page 1 to BRL 18,000.00 on page 2. Check the source before approving. Either case may be referred for review. Earlier approvals remain linked to the previous reader.

The reader uses integer cents, a bounded Brazilian Portuguese grammar and a single explicit correction matching the earlier declaration. A rejected correction leaves the amount unresolved. The export retains both excerpts and pages. Priority and amount matched in 36/36 known synthetic cases, up from 34/36. The 36 targeted tests are development controls. The API checks consistency of corrections from submitted excerpts. It cannot authenticate the source PDF. New wording, quotations and OCR errors require manual review. No new eligible real defense filing with its own urgent request was confirmed. Sensitivity for that group remains unknown.

## Reprodução / Reproduction

Use the [local build](../../README.md), Node 24, Playwright, Chrome and WebKit. Run the PDF batch test from the repository root.

```sh
node --test ui/*.test.mjs evaluation/v81/*.test.mjs evaluation/v82/*.test.mjs
python -m unittest discover -s tests
python -m automation.check_inbox
python -m evaluation.stress.run > /tmp/legalflow-v82-results.json
cmp /tmp/legalflow-v82-results.json evaluation/v82/results.json
node evaluation/v8/evaluate.mjs --strict
node evaluation/defenses/run.mjs --check
node evaluation/v82/journey.cjs http://127.0.0.1:8726/ chrome
node evaluation/v82/journey.cjs http://127.0.0.1:8726/ webkit
```

[Reader](../../ui/evidence.ts) · [API](../../src/pdf_intake.py) · [Credits](../../CREDITS.md)
