# Security architecture · Arquitetura de segurança

| Boundary / Fronteira | Control / Controle |
|---|---|
| GitHub Pages | Static assets and examples. PDFs are read in the browser. / Arquivos estáticos e exemplos. Leitura no navegador. |
| Browser → FastAPI | Local opt-in for stored cases and delivery. / Envio e consulta da fila persistente dependem da opção local. |
| Node-RED → FastAPI | Local webhook for structured submissions. Timer requests a scan every 15 seconds. / Webhook local para envios estruturados. O relógio pede a varredura a cada 15 segundos. |
| Inbox → reader → SQLite | Dedicated directory, up to ten files per batch, 10 MiB and 250 pages per PDF. / Pasta dedicada, até dez arquivos por lote, 10 MiB e 250 páginas por PDF. |

The [local HTTP policy](../src/local_policy.py) accepts localhost and 127.0.0.1 on both FastAPI services. Responses request no storage by compliant HTTP caches and disable MIME sniffing. Host validation does not establish identity. The Node-RED editor is off by default. Keep the webhook and APIs off public networks. Review decisions require a person. The reader applies deterministic rules.

A [política HTTP local](../src/local_policy.py) aceita localhost e 127.0.0.1 nos dois serviços FastAPI. As respostas pedem que caches HTTP compatíveis não as armazenem e desativam a inferência de tipo MIME. A validação do endereço não identifica o usuário. O editor do Node-RED fica desativado por padrão. Mantenha webhook e APIs fora de redes públicas. A revisão depende de uma pessoa. O leitor aplica regras determinísticas.

Shared use would require separate identity, authorization, isolation, retention and operational controls. O uso compartilhado exigiria controles próprios de identidade, autorização, isolamento, retenção e operação.

[Starlette middleware](https://starlette.dev/middleware/#trustedhostmiddleware) · [OWASP HTTP Headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) · [Automation · Automação](../automation/README.md) · [Policy · Política](../SECURITY.md)
