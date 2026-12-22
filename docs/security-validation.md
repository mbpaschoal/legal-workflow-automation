# Security checks · Verificações de segurança

Run from the repository root with the [documented dependencies](../README.md). Execute na raiz com as [dependências documentadas](../README.pt-BR.md).

```sh
python -B -m unittest discover -s tests -p test_local_policy.py -v
python -B -m unittest discover -s tests
python -B -m automation.check_inbox
```

The [four policy tests](../tests/test_local_policy.py) use in-memory HTTP requests and temporary storage. They check both FastAPI services, accepted local names, rejection of missing or unlisted hosts without redirection, persistence only after validation, cache and content-type headers, and generic responses to simulated internal failures.

Os [quatro testes da política](../tests/test_local_policy.py) usam requisições em memória e armazenamento temporário. Conferem os dois serviços FastAPI, nomes locais aceitos, recusa de hosts ausentes ou fora da lista sem redirecionamento, gravação somente após validação, cabeçalhos de cache e tipo de conteúdo e resposta genérica a falhas internas simuladas.

The pilot passed 40 Python tests including these four and a separate inbox check with synthetic PDFs. O piloto passou em 40 testes Python, incluindo esses quatro, e em uma verificação separada da pasta com PDFs sintéticos.

These are regression checks for a local demo. They do not certify production readiness, confidentiality of real documents or protection from another process on the same machine. Os testes cobrem regressões da demonstração local. Não certificam prontidão para produção, confidencialidade de documentos reais ou proteção contra outro processo no mesmo computador.

[Workflow regression · Regressão da automação](../automation/README.md) · [Policy · Política](../SECURITY.md)
