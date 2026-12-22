# Local n8n intake · Recepção local

**Synthetic data only.** This unauthenticated exercise runs on loopback, outside GitHub Pages. It accepts a labelled JSON case or a reader v3 snapshot. The PDF stays in the browser. Use a dedicated database. Never expose these ports.

**Somente dados sintéticos.** O fluxo local não tem autenticação. Mantenha as portas restritas ao computador. Envie um caso em JSON ou o resultado do leitor v3. O PDF permanece no navegador. Use um banco exclusivo.

```mermaid
flowchart LR
    A[POST JSON] --> B[n8n webhook]
    B --> C[FastAPI + Pydantic]
    C --> D[SQLite]
    D --> C
    C --> B
    B --> E[HTTP receipt]
```

## Run · Execução

From the repository root, use Node 24 and Python 3.12 with the project requirements installed. Use a clean terminal without existing n8n configuration. Start a dedicated instance in terminal 1. Each start creates a new temporary profile and prints its location.

Na raiz do projeto, use Node 24 e Python 3.12 com as dependências do projeto instaladas. No terminal 1, sem configuração prévia do n8n, inicie uma instância isolada. Cada execução cria um novo perfil temporário e mostra seu caminho.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --legacy-peer-deps --no-audit --no-fund n8n@2.50.18
PATH="$tools/node_modules/.bin:$PATH" sh automation/start.sh
```

Wait for the editor on 127.0.0.1 port 15679. In terminal 2 run the test **before starting the API**. It starts its own temporary API and database, then closes both. The runner also uses port 15681.

Aguarde o editor na porta 15679. No terminal 2 rode o teste **antes de iniciar a API**. O teste cria e encerra a própria API e o banco temporário. O n8n também usa a porta 15681.

```sh
source .venv/bin/activate
python -m automation.check
```

Expected codes in order · Códigos esperados em ordem

| HTTP | English | Português |
|---|---|---|
| 503 | API offline | API indisponível |
| 503 | Simulated lost receipt after commit | Perda simulada da confirmação após gravar |
| 200 | Replay of first case | Reenvio recuperou o primeiro caso |
| 409 | Same ID, different evidence | Mesmo ID com evidência alterada |
| 422 | Missing evidence | Faltam evidências |
| 201 | Second case created | Segundo caso cadastrado |
| 200 | Second case replayed | Segundo caso reenviado |
| 201 | PDF with conflicting values saved | PDF com divergência salvo |
| 200 | PDF replay | PDF reenviado |
| 422 | Inconsistent review flag | Alerta inconsistente |

## Manual replay · Reenvio manual

In terminal 2, start the API. In terminal 3 run the curl command twice. Stop both services with Ctrl+C. The database survives restarts at the same path.

No terminal 2, inicie a API. No terminal 3, execute o comando curl duas vezes. Encerre os serviços com Ctrl+C. Para manter o histórico de casos, reutilize o mesmo caminho do banco.

```sh
# 2
export LEGALFLOW_DB="$HOME/legalflow-synthetic.sqlite3"
python -m uvicorn src.intake:app --host 127.0.0.1 --port 18727
```

```sh
# 3
curl -i http://127.0.0.1:15679/webhook/legalflow-intake \
  -H 'Content-Type: application/json' \
  -d '{"id":42,"evidence":[{"page":1,"kind":"request","quote":"Requer tutela de urgência."}]}'
```

Expect 201 then 200 on an empty database. After a timeout or 503, resend the same ID and ordered evidence. Stop on 409 or 422 and inspect the input. There is no automatic retry queue. A different ID creates a separate record.

Em banco vazio, espere 201 e depois 200. Após timeout ou 503, reenvie o mesmo ID com as evidências na mesma ordem. Em 409 ou 422, revise a entrada antes de tentar novamente. O reenvio é manual. Outro ID cria outro registro.

## PDF reader · Leitor de PDFs

Keep terminals 1 and 2 running. Build the UI as described in the [README](../README.md). From the project root start the reader in terminal 3.

Mantenha os terminais 1 e 2 ativos. Compile a interface conforme o [README](../README.pt-BR.md). Na raiz, inicie o leitor no terminal 3.

```sh
source .venv/bin/activate
LEGALFLOW_N8N=1 python -m uvicorn src.api:app --host 127.0.0.1 --port 18726
```

1. Open [the local reader](http://127.0.0.1:18726/), choose **Try sample PDF**, then **Send to local n8n**. Repeat to confirm replay. The [sample](../examples/pdf-v3.json) has four excerpts on three pages and conflicting amounts.
2. Confirm the source, approve a synthetic correction and send again. The history grows while the original conflict remains. Undo and referral also require another explicit send.
3. The key combines reader version and file SHA-256. Changed evidence or rewritten history returns 409. Inconsistent flags return 422. Clearing browser history leaves SQLite intact. Use a fresh test database for a clean start.

1. Abra o [leitor local](http://127.0.0.1:18726/), clique em **Testar PDF de exemplo** e **Enviar ao n8n local**. Repita o envio. O [exemplo](../examples/pdf-v3.json) contém quatro trechos em três páginas e valores divergentes.
2. Confira a fonte, aprove uma correção fictícia e reenvie. O histórico cresce e a divergência original permanece. Desfazer e encaminhar também exigem novo envio manual.
3. A chave combina versão do leitor e SHA-256 do arquivo. Evidências alteradas ou histórico reescrito geram 409. Alertas inconsistentes geram 422. Apagar o histórico no navegador mantém o SQLite intacto. Use outro banco de teste para recomeçar.

**Optional export check** · **Conferência opcional da exportação**

Use the current reader v3 export. Replace 4 with the PDF row ID. The first command sends one row. The second checks all exported PDFs against the same database in read-only mode.

Use a exportação do leitor v3. Substitua 4 pelo ID do PDF. O primeiro comando envia uma linha. O segundo compara todos os PDFs exportados com o mesmo banco em modo de leitura.

```sh
python -m src.delivery legalflow.json --id 4
python -m automation.verify_export legalflow.json "$HOME/legalflow-synthetic.sqlite3"
```

Only the selected PDF's SHA-256, page count, findings, review and history travel through the local workflow. The filename, browser ID and file bytes are excluded. The API checks consistency, not source authenticity. Limits per case are 50 pages, 500 facts, 4,000 characters per quote and 500 events. Oversized submissions are rejected without truncation.

O fluxo local envia apenas o SHA-256, total de páginas, achados, revisão e histórico do PDF escolhido. O nome, ID do navegador e arquivo ficam de fora. A API confere a consistência dos dados. A autenticidade da fonte depende de conferência humana. Limites por caso de 50 páginas, 500 evidências, 4.000 caracteres por trecho e 500 eventos. Excedentes são recusados sem corte.

## Stored PDFs · Fila persistente

With the three services running, open **Queue → Local database**. Send a synthetic PDF from **This session**, then open the database again. **Refresh** retrieves confirmed records from the intake API. The home counters still reflect the browser session. Pending cases with an explicit request appear first. Urgent is a subset of pending. Referred and approved cases have separate filters. Undo reopens a case once you send the update.

Select a row to read excerpts, original flags and decisions. **Reopen original** requires the same file. For the demo, [download the synthetic PDF](../ui/public/peticao-demo.pdf). A matching history can be restored in a new browser. Divergent events block the import. Unsent local events stay local until you send them. Browser reset does not clear SQLite. Restart the intake API with the same LEGALFLOW_DB path to keep the queue.

Com os três serviços ativos, abra **Fila → Banco local**. Envie um PDF fictício em **Nesta sessão** e volte ao banco. **Atualizar** consulta os registros confirmados pela API de recebimento. Os contadores da página inicial continuam refletindo a sessão do navegador. Pendências com pedido expresso aparecem primeiro. Urgentes são parte das pendências. Encaminhados e aprovados têm filtros próprios. Desfazer reabre o caso após o reenvio.

Abra uma linha para conferir trechos, alertas originais e decisões. **Reabrir original** exige o mesmo arquivo. Para a demonstração, [baixe o PDF fictício](../ui/public/peticao-demo.pdf). O histórico compatível pode ser recuperado em outro navegador. Eventos divergentes impedem a importação. Decisões locais ainda não enviadas ficam no navegador até o envio. Reiniciar o navegador não apaga o SQLite. Ao reiniciar a API de recebimento, reutilize o caminho de LEGALFLOW_DB para manter a fila.

GET /api/pdf-queue · X-LegalFlow: pdf:v3 · optional SHA-256 lookup via ?sha256=… · summaries omit excerpts · local synthetic use only.

## Search and pages · Busca e páginas

In **Queue → Local database**, enter the beginning of the PDF ID or a literal excerpt and press Enter. Search ignores case and accents. Counts cover every matching page. Changing the search, filter or size returns to page 1. Select 10, 25, 50 or 100 rows. Use the page number to jump directly. The identifier is derived from the file, not the filename. Search uses query parameters that can appear in local logs. Use synthetic terms only.

Em **Fila → Banco local**, digite o início do ID do PDF ou parte de um trecho e pressione Enter. A busca ignora maiúsculas e acentos. Os totais incluem todas as páginas encontradas. Mudar a busca, o filtro ou o tamanho volta à primeira página. Escolha 10, 25, 50 ou 100 registros e use o número da página para ir diretamente a ela. O ID vem do conteúdo do PDF. O nome do arquivo fica fora da busca. Termos de busca podem aparecer em logs locais. Use apenas dados fictícios.

`GET /api/pdf-queue?state=urgent&q=cartao&page=1&size=25` with header `X-LegalFlow: pdf:v3`. States are all, pending, urgent, forwarded and approved. The default size is 25. Query length is limited to 120 characters. Out-of-range pages above the last page return the last available page. Empty results return page 1 with zero cases.

[Measurements and reproduction](../docs/queue-performance.md)
