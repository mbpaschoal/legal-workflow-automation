# LegalFlow AI

[English](README.md) · [Fluxo e arquitetura](docs/discovery.md)

Protótipo local para priorizar a conferência de petições bancárias. A entrada contém **evidências sintéticas já rotuladas**. Leitura de PDFs e avaliação de modelos são etapas futuras.

## Execução na raiz do repositório

Python 3.9+ com SQLite 3.24+ e biblioteca padrão.

```sh
python3 -B src/legalflow.py
python3 -B -m unittest discover -s tests -v
```

O primeiro comando importa [três casos](examples/cases.json) em legalflow.sqlite3. Cada linha exibe ID, prioridade, motivo e valor em centavos. A fila retorna 1 e 3 nessa ordem. Repita para conferir o reenvio. Use --db :memory: para uma execução isolada ou --input CAMINHO para outro arquivo no formato do exemplo.

## Regras

Cada ID inteiro positivo identifica uma submissão. As evidências exigem página positiva, trecho e tipo (request, precedent, decision ou amount). Valores usam centavos inteiros não negativos. Pedido expresso tem prioridade 1. Valor ausente ou conflitante fica nulo e exige revisão com prioridade 2, salvo pedido urgente. O menor ID desempata.

Reenviar o mesmo ID com evidências diferentes, inclusive em outra ordem, rejeita o lote. O programa confia nos rótulos e valores fornecidos. Conferir a fonte original e detectar o mesmo documento com IDs diferentes exigem etapas adicionais.
