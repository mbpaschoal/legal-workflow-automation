# v14 · O que mudaria na triagem? / What would change in intake?

Este ensaio separa três perguntas. O leitor identificou pedido urgente e valor de mérito? Quanto tempo de computador consumiu a função? Sob quais premissas a capacidade adicional compensaria os custos? **Não houve observação de trabalho humano.** São textos sintéticos em português. Os testes desta etapa tratam da lista complementar de pedidos, sem medir OCR, prazo judicial, prioridade final do sistema ou o fluxo completo de PDFs.

## Reproduzir / Reproduce

Na raiz, com Node 24 e Python 3.12, sem serviço ou cadastro. Para o conjunto de casos, a saída padrão contém a comparação e a saída de erro traz tempos em milissegundos, incluindo a primeira chamada. O percentil 95 é a observação de posição arredondada para cima. Não extrapole uma execução curta.

    node evaluation/v14/paired.mjs control
    node evaluation/v14/paired.mjs reserve
    node evaluation/v14/paired.mjs blind
    node --test evaluation/v14/paired.test.mjs ui/requests.test.mjs
    python3 -B -m evaluation.v14.economics
    python3 -B -m unittest evaluation.v14.test_economics evaluation.v14.test_quality

| Lote sintético | Primeiro ensaio | Reteste após ajuste |
|---|---|---|
| [12 controles](control.json) | 6 urgências omitidas, 6 erros de valor, 10 casos afetados | 12/12 conjuntos |
| [6 reservados](reserve.json) | 2 omissões de urgência | 6/6 conjuntos |
| [6 adicionais](blind.json) | 3 omissões de urgência, 1 de valor | 6/6 conjuntos |

Os lotes passam a ser regressão após consulta. O primeiro teste perdeu tutelas em “Dos pedidos”. A separação de frases permite distinguir uma decisão narrada de um novo pedido. Uma menção a precedente ainda requer leitura do contexto. A regra cobre padrões específicos. O gabarito representa uma referência ideal. A simulação alterna a ordem dos braços por caso. Cada erro exige retrabalho estimado de quatro minutos por caso e interrompe a recomendação, mesmo se o tempo simulado cair.

## Cenários fictícios em 12 meses

O banco teria 300 casos/mês e a banca 100. A análise levaria 12 minutos no fluxo manual e oito com assistência, a R$ 50/h. A revisão continuaria com quatro minutos a R$ 120/h. O custo manual de tempo seria R$ 18 por caso. No banco, 75% de adesão liberariam 180 horas anuais. Só 60% do valor de capacidade de R$ 9.000 seriam convertidos em benefício. Deduzir R$ 2.200 iniciais e R$ 220 por mês deixaria R$ 560. A capacidade não é somada de novo. Nenhum desembolso foi feito.

| Saldo projetado em reais | Conservador 40% e 25% | Base 75% e 60% | Otimista 95% e 80% |
|---|---:|---:|---:|
| Banco | −3.640 | 560 | 4.280 |
| Banca | −1.360 | 40 | 1.280 |

Percentuais representam adesão e conversão, respectivamente. Abaixo de 53,78% de conversão com adesão de 75%, o banco não cobre os custos no horizonte considerado. A hipótese de uso precisa ser confirmada antes de qualquer investimento. O módulo testa também adesão e volume nulos, ganho negativo, custo elevado e custo zero. Nesse último caso o ROI é indefinido.

## English

Each synthetic text is paired with an ideal answer key. Order alternates. Only extraction runtime is measured. Human effort, adoption and conversion of capacity are assumptions. A missed urgent request, false alert or incorrect amount blocks the recommendation. All three sets were used for corrections and are now regression data. The table reports faults on the first attempt and results after fixes. No human time savings, deployment or financial return have been demonstrated.

The fictional bank and law firm handle 300 and 100 cases per month. At 75% adoption and 60% conversion, simulated net benefits after twelve months are BRL 560 and BRL 40. Both turn negative under conservative assumptions. The annual bank model values 180 released hours at BRL 9,000 and counts BRL 5,400 as realizable before BRL 4,840 in costs. Review remains mandatory. [Sources and credits](../../CREDITS.md).

**Contraprova final do QA.** Em [test_quality.py](test_quality.py), cinco de seis textos adicionais passaram antes da última correção. Uma urgência escrita “em caráter liminar” foi omitida. A decisão automática do ensaio foi interromper mesmo com tempo hipotético menor. O ajuste preservou o valor e recuperou a urgência. Os 30 casos passam agora como regressão. O primeiro lote teve mediana de 0,094 ms e p95 de 4,136 ms para 12 chamadas locais na execução intermediária que recuperou as seis tutelas. Máquina e aquecimento afetam a medida.

**Final QA challenge.** Five of six additional texts initially matched. One missed request stopped the comparison despite a simulated time benefit. The corrected set is now regression data. Only the extraction function was timed, excluding document intake, rendering and human review.
