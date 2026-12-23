# LegalFlow AI v16 · Ensaio de implantação / Rollout exercise

## Português

Na raiz do repositório, execute `python3 -m evaluation.v16.rollout` e compare a saída com [rollout.json](rollout.json). Rode `python3 -m unittest evaluation.v16.test_rollout evaluation.v14.test_economics` para conferir as contraprovas. O ensaio usa o marco de entrada v15 `62f08e5` e insumos sintéticos determinísticos. Os papéis, etapas e decisões são fictícios. A simulação roda em memória e gera a saída padrão. O teste do ERP e a verificação de acessibilidade ficam nas jornadas próprias.

**Premissas antes do ensaio.** Banco com 300 casos elegíveis/mês e oito participantes fictícios. Escritório com 100 casos/mês e quatro participantes. Os números da adoção usam participantes únicos e duas semanas. Os mínimos são 75% para cada indicador de treinamento (treinados/elegíveis), ativação (primeiro uso/treinados) e recorrência (retornaram/ativados). Abandono significa ausência na segunda semana entre os ativados, com limite de 25%. A desistência explícita após treinamento tem indicador separado. Fonte, prioridade e classificação de pedido devem ser preservadas na retomada. P0/P1 aberto ou modo manual interrompe expansão. Operação propõe e revisor fictício aprova ou veta. A expansão também exige ganho líquido positivo para a construção interna no cenário-base.

| Perfil | Treinamento | Ativação | Recorrência | Abandono | Decisão após reteste |
|---|---:|---:|---:|---:|---|
| Banco | 8/8 | 7/8 | 6/7 | 1/7 | Expandir à próxima turma sintética |
| Escritório | 3/4 | 2/3 | 1/2 | 1/2 | Corrigir e reavaliar adoção |

**Interrupção e manutenção.** Cada perfil ensaia um pedido urgente. O contrato v2 incompleto é rejeitado. A operação mantém o pedido na fila manual simulada com fonte, página e prioridade, redige o aviso local e registra a proposta. O revisor veta a expansão. Suporte abre chamado, engenharia corrige o encaminhamento e a operação ensaia retorno ao v1. O revisor confere o reteste antes do retorno ao v2. A fila de manutenção ordena severidade e valor hipotético, com o chamado crítico encerrado e acompanhamento de suporte pendente. A versão do contrato pertence ao encaminhamento fictício de treinamento.

**Valor.** [Cálculo v14](../v14/economics.py) aplicado ao mesmo horizonte de 12 meses e às mesmas premissas de volume, minutos, revisão e conversão em cada perfil. Base manual anual de R$ 64.800 e R$ 21.600, respectivamente. O custo de manter é a referência incremental de R$ 0. Os custos hipotéticos do fornecedor são R$ 500 de implantação e R$ 360/mês no banco e R$ 250 e R$ 25/mês no escritório. A mensalidade inclui infraestrutura e manutenção. Integração, treinamento, supervisão e suporte permanecem como custos separados. Duas hipóteses mudam entre conservador, base e otimista (adesão de 40/75/95% e conversão de 25/60/80%). São premissas de projeção, separadas dos índices do grupo fictício.

| Valor líquido base em BRL | Manter | Construir | Contratar hipotético |
|---|---:|---:|---:|
| Banco | 0 | 560 | −2.420 |
| Escritório | 0 | 40 | 250 |

Manter lidera nos dois cenários conservadores. O ensaio conta eventos e compara resultados calculados. Seus números não comprovam uso, economia, capacidade operacional, qualidade do fornecedor ou conformidade. O cenário comercial não autoriza contratação. Ensaiar o encaminhamento em memória foi suficiente para provar a regra de parada e reteste desta camada. Usar ERP ou uma contratação teria aumentado as fronteiras e o risco.

## English

From the repository root, run `python3 -m evaluation.v16.rollout` and compare the output with [rollout.json](rollout.json). Run `python3 -m unittest evaluation.v16.test_rollout evaluation.v14.test_economics` for counterexamples. This exercise uses the v15 entry commit `62f08e5` and deterministic synthetic inputs. Roles, actions and decisions are fictional. It runs in memory and prints the results. ERP and accessibility evidence have separate test journeys.

**Predefined gates.** Train at least 75% of eligible participants, activate at least 75% of those trained and retain at least 75% of those activated in week two. At most 25% of activated participants may fail to return. Explicit withdrawal after training is tracked separately. Preserve source, urgency and request classification during recovery. An open P0/P1 incident or manual operation blocks expansion. Operations proposes and a distinct reviewer approves or vetoes. Expansion also requires a positive modeled build benefit in the base case.

The bank passes the adoption gates and expands to the next synthetic group after recovery. The firm records 2/3 activation and 1/2 recurrence, so its decision is to correct and reevaluate. Both exercise an urgent request that is rejected under an incomplete v2 handoff. Operations routes it through the simulated manual queue, drafts a local notice and records a proposal. The reviewer vetoes expansion. Support opens a ticket, engineering corrects the handoff, and operations rehearses reversal to v1. The reviewer validates the return to v2. The maintenance queue ranks severity before estimated value. Support follow-up remains open.

The economics projection applies the v14 calculator to the same 12-month horizon for keeping, building or hypothetically contracting. The bank models 300 eligible cases monthly and the firm models 100. The base case favors building for the bank (BRL 560 net) and hypothetical contracting for the firm (BRL 250 net). Keeping the manual workflow leads in both conservative cases. The assumptions support sensitivity testing. Adoption, savings, vendor performance and compliance remain unobserved.

## Fontes e rastreabilidade / Sources and traceability

- **N5-01, E/F.** Comparação original com mesmas unidades e horizonte, inspirada na seleção de alternativas e na análise de sensibilidade. Preços e limiares são escolhas internas. A contraprova conservadora inverte a preferência. [HM Treasury, The Green Book 2026, cap. 6, Sensitivity analysis and switching values](https://www.gov.uk/government/publications/the-green-book--2/the-green-book-2026#sensitivity-analysis-and-switching-values).
- **N5-09/11, C/F.** Treinamento por papel, ativação em turmas e monitoramento de recorrência adaptados para ensaio local. As contraprovas verificam coorte vazia, eventos incompatíveis e ausência de revisão. [CLOC Core 12, Training & Development and Practice Operations](https://cloc.org/what-is-legal-ops/).
- **N5-11/12, A/F.** Sequência de interrupção, validação e retorno adaptada para um encaminhamento em memória. A contraprova rejeita perda de prioridade, mudança de fonte ou deferimento indevido e versão incompatível. Sem alegação de adoção do framework. [NIST SP 800-34 Rev. 1, §§ 3.6, 4.2 e 4.3](https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final).
- **N5-12, B/F.** Cálculo reaproveita o `Decimal` da biblioteca padrão já usada pela v14. Versão de referência 3.12.16, PSF License. Código, materiais e ativos de terceiros não foram incorporados. [CPython, Decimal 3.12](https://docs.python.org/3.12/library/decimal.html) · [CPython, licença v3.12.16](https://github.com/python/cpython/blob/v3.12.16/LICENSE).
