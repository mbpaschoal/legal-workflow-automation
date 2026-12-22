# Contestações • Defesa em foco | Statements of defense

[Resultados da v6.2 e exemplo · Current results and sample](V62.md)

**22/12/2026 · [v6.1 congelada](https://github.com/mbpaschoal/legal-workflow-automation/tree/01fec22)**

Em 20 contestações, o leitor sinalizou urgência indevida em sete. Três dessas sete saíram sem indicação de revisão. **Encaminhe toda contestação para leitura humana**, inclusive quando `needsReview` for falso. O teste mede se a defesa formulou um novo pedido próprio de tutela provisória. A peça pode exigir atenção imediata por outros motivos, inclusive prazos ou uma liminar em vigor.

## Como testamos

Selecionamos na [Plataforma JUMA da PUC-Rio](https://plataformajuma.jur.puc-rio.br/) 20 PDFs públicos de 17 processos, com 356 páginas. Os hashes SHA-256 diferem entre si e dos 78 PDFs anteriores. A novidade é por arquivo. Há concentração de litígios coletivos e ambientais com réus institucionais. Evite extrapolar para contestações bancárias.

Registramos antes da execução as páginas de referência, valor e prioridade. Conferimos o texto com outro leitor (PDFium) e inspecionamos visualmente trechos de oito documentos. O gabarito é técnico, sem arbitragem jurídica independente. Executamos duas vezes o [leitor em lote](../../ui/batch.mjs) com PDF.js e o [extrator](../../ui/evidence.ts), com resultados idênticos e nenhuma página marcada como ilegível. Descartamos PDFs e textos temporários. A publicação limita-se aos agregados e exemplos inventados.

| Recorte real, com sobreposição | Peças | Alertas indevidos |
|---|---:|---:|
| Negativa expressa e alternância entre autor e defesa | 20 | 7 |
| Teses ou pedidos subsidiários, inclusive condicionais | 15 | 5 |
| Oposição a medida ou manutenção de indeferimento | 10 | 5 |

Todas as referências eram P2. Houve 13 negativos corretos e 7 falsos positivos (35%), em sete processos distintos. Sem positivos reais, a sensibilidade fica indeterminada. A revisão foi indicada em 17/20, incluindo 4/7 erros. A ausência do aviso não equivale a aprovação. O valor da causa e a página coincidiram em 6/6, e 14/14 permaneceram sem valor.

### Por que o alerta apareceu

Após o teste, examinamos os 11 trechos sinalizados em dez páginas. Sete relatavam pleitos da parte autora, dois pediam revogação ou manutenção de indeferimento, um mencionava tutela jurisdicional em geral e outro reproduzia um precedente. Uma quebra de linha pode separar o verbo do objeto do pedido.

Negar responsabilidade e, se houver condenação, pedir que se limite o valor é uma defesa condicional. Também há relatos incompatíveis entre as partes. Não confirmamos contradição interna inequívoca de uma mesma parte sob as mesmas condições. A v6.1 atribui prioridade e não classifica contradições nem identifica explicitamente o interlocutor.

## Controles sintéticos reproduzíveis

Na raiz do repositório, com Node 24, execute

```sh
node evaluation/defenses/run.mjs
node evaluation/defenses/run.mjs --check
```

Os [dez pares](controls.json) isolam o texto em uma página simulada por variante. Cada par traz um negativo e um positivo com pedido urgente da defesa. O comando com `--check` verifica igualdade com a [linha de base da v6.2](baseline-v62.json). A [linha de base anterior](baseline.json) preserva os erros conhecidos da v6.1. Execute sem essa opção para comparar outra versão.

| Pares sintéticos | Negativos corretos | Positivos corretos |
|---|---:|---:|
| Negação e oposição | 4/4 | 4/4 |
| Subsidiariedade | 2/2 | 2/2 |
| Contradições factuais deliberadas | 2/2 | 2/2 |
| Mudança de interlocutor | 1/2 | 1/2 |

DC-09 gerou alerta pelo pedido do autor. DC-10 perdeu a cautelar própria após o parecer. Acertar a prioridade diante de uma contradição não demonstra que o leitor a detectou. Os controles foram criados após a análise dos erros e ficam separados dos resultados em documentos reais.

## English summary

Two runs of the frozen reader on 20 previously unseen public Brazilian defenses (17 proceedings, 356 pages) produced identical results. None contained a new affirmative request for interim relief by the defense under our working labels. Seven false alerts, three without a review flag, make human review essential for every defense. Real-world sensitivity remains unknown. We found opposing accounts and conditional arguments but no confirmed internal contradiction. The separate synthetic pairs yielded 9/10 true negatives and 9/10 true positives. They test priority only. The commands above reproduce the synthetic baseline, including both known errors.
