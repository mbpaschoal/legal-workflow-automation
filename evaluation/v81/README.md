# LegalFlow AI v8.1 · Regressão / Regression

[Usar a demonstração / Try the demo](../v8/README.md) · [Referência congelada / Frozen reference](../v8/gold.json) · [Antes / Before](../v8/results.json) · [Depois / After](results.json)

| Medida / Measure | v8.0 | v8.1 |
|---|---:|---:|
| Urgências detectadas / Urgent requests found | 5/5 | 5/5 |
| Alertas de urgência indevidos / False urgent alerts | 1/19 | 0/19 |
| Valores e abstenções / Amounts and abstentions | 6/6 + 18/18 | 6/6 + 18/18 |
| Perfil do documento / Document type | 24/24 | 24/24 |
| Pares OCR com tipos de aviso esperados / OCR pairs with expected warning types | 26/27 | 27/27 |

O leitor trata um pedido citado em uma decisão como relato. A prioridade passa de 1 para 2 e a revisão continua obrigatória. O trecho da parte e o ato judicial conservam a página. O aviso específico de mudança de “não” exige um indício jurídico na oração. A diferença entre leituras continua visível, mesmo sem esse aviso. Datas e valores têm verificações próprias.

Os 24 textos e 27 pares simulados já eram conhecidos ao ajustar as regras. Os campos version e sample no JSON identificam o lote original da v7.0. Os [11 testes pareados](paired.test.mjs) incluem os dois erros conhecidos e novos controles, alguns usados durante o ajuste. Não medem a precisão em processos inéditos. O leitor pressupõe uma peça por PDF, com título explícito na primeira página. Anexos, títulos ambíguos e vocabulário fora da lista podem causar erros. Confira sempre a fonte. Só use dados fictícios.

A chave pdf:v8.1 separa novas revisões das versões anteriores. A busca por prefixo usa os 64 caracteres finais da chave. O reenvio do mesmo arquivo na mesma versão mantém um único registro. O histórico local antigo permanece consultável.

A request reported in a ruling now stays in review without triggering urgent priority. The specific OCR negation warning requires a legal cue in the affected clause. The two readings remain available. Dates and amounts have separate checks. Reader-specific keys preserve earlier decisions without applying them to new extractions. Repeated imports on the same reader remain idempotent.

This is regression evidence on a known synthetic set, including simulated OCR pairs. JSON version and sample describe the original v7.0 dataset. The 11 paired tests include both known failures and development controls. Use one document per PDF. Mixed filings, unclear headings or vocabulary outside the rules can cause misses. Review the source and use fictional data only.

## Reprodução / Reproduction

Use Node 24 and the [local setup](../../README.md). Run from the repository root.

```sh
node evaluation/v8/evaluate.mjs --strict
node --test ui/*.test.mjs evaluation/v81/*.test.mjs
python -m unittest discover -s tests
python -m automation.check_inbox
```

[Reader](../../ui/evidence.ts) · [OCR](../../ui/ocrChecks.ts) · [Persistence](../../tests/test_pdf_intake.py) · [Credits](../../CREDITS.md)
