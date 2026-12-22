# Local automation · Automação local

[Credits and licenses · Créditos e licenças](../CREDITS.md)

**Synthetic data only.** This unauthenticated exercise runs on loopback, outside GitHub Pages. It accepts a labelled JSON case or a reader v3, v4, v5, v6, v6.1, v6.2, v6.3, v8.1 or v8.2 snapshot. The manual reader keeps the file in the browser. The optional folder reader runs on the local machine. Use a dedicated database. Never expose these ports.

**Somente dados sintéticos.** O fluxo local não tem autenticação. Mantenha as portas restritas ao computador. Envie um caso em JSON ou o resultado do leitor v3, v4, v5, v6, v6.1, v6.2, v6.3, v8.1 ou v8.2. Na leitura manual, o PDF fica no navegador. Na pasta automática, o leitor roda na máquina local. Use um banco exclusivo.

```mermaid
flowchart LR
    A[POST JSON] --> B[Node-RED webhook]
    B --> C[FastAPI + Pydantic]
    C --> D[SQLite]
    D --> C
    C --> B
    B --> E[HTTP receipt]
```

## Run · Execução

From the repository root, use Node 24 and Python 3.12 with the project requirements installed. In terminal 1, install Node-RED in a separate temporary directory and start the webhook. Keep the `tools` variable and updated `PATH` in this terminal to reuse the installation.

Na raiz do projeto, use Node 24 e Python 3.12 com as dependências do projeto instaladas. No terminal 1, instale o Node-RED em uma pasta temporária separada e ligue o webhook. Mantenha a variável `tools` e o `PATH` atualizado nesse terminal para reutilizar a instalação.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --ignore-scripts --omit=optional --no-audit --no-fund node-red@5.0.12
export PATH="$tools/node_modules/.bin:$PATH"
sh automation/start.sh
```

The webhook listens at `127.0.0.1:15679`. To start the timer as well, set `LEGALFLOW_WATCH=1` when launching the script or use the [folder monitor](#automatic-inbox) to start all three services. To test the webhook, wait for Node-RED to start its flows, then run the check below in terminal 2 **before starting the intake API**. The check opens its own temporary API on port 18727 and closes it after the test.

O webhook usa `127.0.0.1:15679`. Para ativar também o agendamento, defina `LEGALFLOW_WATCH=1` ao iniciar o script ou use o [monitor da pasta](#automatic-inbox) para iniciar os três serviços. Para testar o webhook, aguarde a inicialização dos fluxos do Node-RED e rode a verificação abaixo no terminal 2 **antes de iniciar a API de recebimento**. O teste abre a própria API temporária na porta 18727 e a encerra ao terminar.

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
LEGALFLOW_AUTOMATION=1 python -m uvicorn src.api:app --host 127.0.0.1 --port 18726
```

1. Open [the local reader](http://127.0.0.1:18726/), choose **Try sample PDF**, then **Send to local workflow**. Repeat to confirm replay. The [sample](../examples/pdf-v3.json) has four excerpts on three pages and conflicting amounts.
2. Confirm the source, approve a synthetic correction and send again. The history grows while the original conflict remains. Undo and referral also require another explicit send.
3. The key combines reader version and file SHA-256. Changed evidence or rewritten history returns 409. Inconsistent flags return 422. Clearing browser history leaves SQLite intact. Use a fresh test database for a clean start.

1. Abra o [leitor local](http://127.0.0.1:18726/), clique em **Testar PDF de exemplo** e **Enviar ao fluxo local**. Repita o envio. O [exemplo](../examples/pdf-v3.json) contém quatro trechos em três páginas e valores divergentes.
2. Confira a fonte, aprove uma correção fictícia e reenvie. O histórico cresce e a divergência original permanece. Desfazer e encaminhar também exigem novo envio manual.
3. A chave combina versão do leitor e SHA-256 do arquivo. Evidências alteradas ou histórico reescrito geram 409. Alertas inconsistentes geram 422. Apagar o histórico no navegador mantém o SQLite intacto. Use outro banco de teste para recomeçar.

**Optional export check** · **Conferência opcional da exportação**

Use the current v8.2 export. The API header stays at pdf:v3 for compatibility. Each reader version has separate decisions for the same file. Files left in the monitored folder can create a new v8.2 entry without inheriting approval. Exports without a reader version default to v3. Replace 4 with the PDF row ID. The first command sends one row. The second checks all exported PDFs against the same database in read-only mode.

Use a exportação do leitor v8.2. O cabeçalho da API permanece em pdf:v3 por compatibilidade. Cada versão mantém decisões separadas para o mesmo arquivo. PDFs mantidos na pasta podem gerar uma nova entrada v8.2 sem herdar aprovação. Exportações sem versão são tratadas como v3. Substitua 4 pelo ID do PDF. O primeiro comando envia uma linha. O segundo compara todos os PDFs exportados com o mesmo banco em modo de leitura.

```sh
python -m src.delivery legalflow.json --id 4
python -m automation.verify_export legalflow.json "$HOME/legalflow-synthetic.sqlite3"
```

Only the selected PDF's SHA-256, page count, findings, review and history travel through the local workflow. The filename, browser ID and file bytes are excluded. The API checks consistency, not source authenticity. Limits per case are 250 pages, 500 facts, 4,000 characters per quote and 500 events. Oversized submissions are rejected without truncation.

O fluxo local envia apenas o SHA-256, total de páginas, achados, revisão e histórico do PDF escolhido. O nome, ID do navegador e arquivo ficam de fora. A API confere a consistência dos dados. A autenticidade da fonte depende de conferência humana. Limites por caso de 250 páginas, 500 evidências, 4.000 caracteres por trecho e 500 eventos. Excedentes são recusados sem corte.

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

## Automatic inbox

**PT · Monitorar uma pasta local.** Use apenas PDFs fictícios em uma pasta exclusiva, fora de unidades compartilhadas. Esta opção inicia os três serviços juntos. Encerre instâncias anteriores nas mesmas portas. Na raiz do projeto, use o ambiente Python do README, instale as dependências da interface e compile o projeto. Requer Node 24 com suporte a TypeScript, Node-RED 5.0.12 no PATH e macOS ou Linux. Se usou a instalação temporária acima, mantenha a variável tools no mesmo terminal e use `export PATH="$tools/node_modules/.bin:$PATH"`.

**EN · Watch a local folder.** Use synthetic PDFs only in a dedicated directory outside shared drives. This starts all three services together. Stop previous instances on the same ports. From the repository root, use the README Python environment, install UI dependencies and build the app. Requires Node 24 with TypeScript support, Node-RED 5.0.12 on PATH and macOS or Linux. If using the temporary install above, keep the tools variable in the same terminal and run `export PATH="$tools/node_modules/.bin:$PATH"`.

```sh
source .venv/bin/activate
export LEGALFLOW_INBOX="$HOME/LegalFlow AI/Entrada"
export LEGALFLOW_DB="$HOME/legalflow-synthetic.sqlite3"
mkdir -p "$LEGALFLOW_INBOX"
python -m automation.check_inbox
python -m automation.monitor
```

**Teste.** Copie alguns dos [20 PDFs fictícios](../evaluation/pdfs) para Entrada. Em [LegalFlow local](http://127.0.0.1:18726/), clique em **Fila → Banco local → Atualizar**. O painel mostra a última verificação, pendências e até 20 arquivos com falha. Selecione um caso e reabra o PDF original para conferir as páginas. Envie decisões manualmente. Ctrl+C encerra os serviços. Após reiniciar, os arquivos que chegaram durante a pausa entram na próxima verificação.

**Try it.** Copy some of the [20 synthetic PDFs](../evaluation/pdfs) into Entrada. In [local LegalFlow](http://127.0.0.1:18726/), select **Queue → Local database → Refresh**. The panel shows the latest check, remaining work and up to 20 failures. Select a record and reopen the original to inspect pages. Send review decisions manually. Ctrl+C stops the services. Files added while offline are picked up after restart.

### Escopo da automação

- O [agendamento do Node-RED](flows.json) solicita a verificação a cada 15 segundos. Apenas o [leitor local](../src/inbox.py) acessa a pasta configurada. O endereço da pasta não pode ser escolhido na requisição. A execução usa um processo de recepção e ignora disparos sobrepostos.
- Cada rodada tenta até dez arquivos .pdf visíveis no primeiro nível, sem links ou subpastas. Aguarda três segundos desde a última escrita. Para cópias demoradas, termine o download fora da pasta e mova o arquivo completo para dentro.
- Até 10 MiB, 250 páginas e 12 segundos de leitura por arquivo. PDFs sem texto exigem revisão humana. Sem OCR. Substitua um arquivo com falha para tentar novamente. Não altere o nome para corrigir uma falha de conteúdo.
- O arquivo original não é alterado. O banco guarda trechos e decisões. Os nomes das falhas aparecem no painel local. O resumo devolvido ao Node-RED contém apenas contagens e horário. A contagem de novos registros é relativa à execução atual. Após reiniciar, arquivos conhecidos contam como já cadastrados.
- O agendamento exige os serviços em execução. Não há inicialização automática com o sistema, autenticação ou encaminhamento externo. A demonstração pública não monitora o computador.

### Automation scope

The [Node-RED schedule](flows.json) requests a local scan every 15 seconds. Only the [local reader](../src/inbox.py) opens the preconfigured folder. One intake process skips overlapping ticks. Each scan attempts up to ten visible top-level PDFs, excluding links and subdirectories. It waits three seconds after the last write. Move completed files into the inbox for slow transfers. Limits are 10 MiB, 250 pages and 12 seconds per file. Replace failed files to retry. Image-only pages require manual review. No OCR.

Originals stay untouched. The database retains excerpts and decisions. Failed filenames are displayed locally. Node-RED receives counts and time only. New records are counted for the current run. Known files count as duplicates after restart. Services must remain running. There is no automatic startup at login, authentication or external referral. The public demo cannot monitor local folders.

## Node-RED editor · Editor do Node-RED

The editor is disabled by default. For local inspection, run `node-red admin hash-pw` with the same installation and set `LEGALFLOW_EDITOR_HASH` to the generated bcrypt hash (cost 8–14) in the terminal that starts Node-RED. Sign in as `legalflow` with the password you chose at [the loopback editor](http://127.0.0.1:15679/editor/). Keep the hash out of source control. The editor uses a temporary profile. Export any edits you want to keep before stopping the service. [Node-RED guide to editor authentication](https://nodered.org/docs/user-guide/runtime/securing-node-red).

O editor fica desativado por padrão. Para inspecionar os fluxos localmente, execute `node-red admin hash-pw` com a mesma instalação e defina `LEGALFLOW_EDITOR_HASH` com o hash bcrypt gerado (custo 8–14) no terminal que inicia o Node-RED. Entre como `legalflow` com a senha que escolheu no [editor local](http://127.0.0.1:15679/editor/). Mantenha o hash fora do controle de versão. O editor usa um perfil temporário. Exporte as alterações que quiser guardar antes de encerrar o serviço. [Guia de autenticação do editor do Node-RED](https://nodered.org/docs/user-guide/runtime/securing-node-red).

After generating the hash, stop the existing instance. Paste the hash when `read` waits for input to keep it out of the command history. To disable the editor again, stop the service, unset the variable and restart.

Depois de gerar o hash, encerre a instância em execução. Cole o hash quando o `read` aguardar a entrada, para mantê-lo fora do histórico de comandos. Para voltar ao modo sem editor, encerre o serviço, remova a variável e reinicie.

```sh
IFS= read -r LEGALFLOW_EDITOR_HASH
export LEGALFLOW_EDITOR_HASH
sh automation/start.sh
```

## Engine migration · Migração do motor

Beatriz chose Node-RED to keep visual flow editing under an open-source license. Codex implemented the migration. The historical [n8n intake](intake.json) and [n8n schedule](folder.json) and the current [Node-RED flows](flows.json) and [settings](settings.js) provide a hands-on exercise with both engines. Run the same synthetic webhook check and folder scenario once per engine for a direct comparison.

Beatriz escolheu o Node-RED para manter a edição visual com licença livre. O Codex implementou a migração. Os fluxos históricos de [recebimento do n8n](intake.json) e [agendamento do n8n](folder.json) e os [fluxos atuais do Node-RED](flows.json) com sua [configuração](settings.js) permitem praticar nos dois motores. Execute a mesma verificação sintética do webhook e o mesmo cenário de pasta uma vez em cada motor para comparar.

| Action / Ação | n8n | Node-RED |
|---|---|---|
| Receive a submission / Receber submissão | Webhook | HTTP In |
| Submit to FastAPI / Encaminhar à FastAPI | HTTP Request | HTTP Request |
| Return the API receipt / Devolver a confirmação da API | Respond to Webhook | HTTP Response |
| Trigger a scan every 15 seconds / Disparar uma varredura a cada 15 segundos | Schedule Trigger | Inject |
| Invoke the scanner / Chamar a varredura | HTTP Request | HTTP Request |
| Format requests and handle transport failures / Preparar requisições e tratar falhas de transporte | HTTP Request and Respond to Webhook configuration / Configuração dos nós HTTP Request e Respond to Webhook | Function and Catch / Function e Catch |

The flows forward the webhook to `POST /submissions` with a 10-second timeout and call `POST /folder/scan` with `X-LegalFlow: folder:v1` and a 150-second timeout. Node-RED uses fixed loopback destinations and follows no redirects. FastAPI and the reader own persistence, deduplication and the scan rules. [Node-RED interval recipe](https://cookbook.nodered.org/basic/trigger-at-interval) · [HTTP Request implementation, 5.0.12](https://github.com/node-red/node-red/blob/5.0.12/packages/node_modules/%40node-red/nodes/core/network/21-httprequest.js).

O webhook repassa a requisição para `POST /submissions` com limite de 10 segundos. O agendamento dispara `POST /folder/scan` com `X-LegalFlow: folder:v1` e limite de 150 segundos. O Node-RED usa destinos fixos em loopback e não segue redirecionamentos. A FastAPI e o leitor cuidam da persistência, da deduplicação e das regras da varredura. [Receita de agendamento do Node-RED](https://cookbook.nodered.org/basic/trigger-at-interval) · [Implementação do nó HTTP Request, versão 5.0.12](https://github.com/node-red/node-red/blob/5.0.12/packages/node_modules/%40node-red/nodes/core/network/21-httprequest.js).

### Rollback · Reversão

1. Stop every LegalFlow service, including the timer, and make a SQLite backup of the existing database at `LEGALFLOW_DB`. Keep using the same database path and, for the monitor, the same `LEGALFLOW_INBOX`. Only one engine runs at any time.
2. With the existing n8n 2.50.18 binary on `PATH`, run `LEGALFLOW_ENGINE=n8n sh automation/start.sh` for webhook only, or `LEGALFLOW_ENGINE=n8n python -m automation.monitor` for folder monitoring. The webhook, APIs and UI keep their loopback ports. n8n also needs port 15681 for its runner broker.
3. In the synthetic queue, refresh the existing records and resend an unchanged saved case. Expect HTTP 200 and a single record. With folder monitoring, add one new synthetic PDF and confirm one new record after a scan. To return to Node-RED, stop all services again, restore the Node-RED binary to `PATH` and launch with `LEGALFLOW_ENGINE=node-red`.

1. Encerre todos os serviços do LegalFlow, inclusive o agendamento, e faça um backup do SQLite em `LEGALFLOW_DB`. Reutilize o mesmo caminho do banco e, no modo de monitoramento, a mesma pasta `LEGALFLOW_INBOX`. Mantenha apenas um motor ativo por vez.
2. Com o binário existente do n8n 2.50.18 no `PATH`, execute `LEGALFLOW_ENGINE=n8n sh automation/start.sh` só para o webhook ou `LEGALFLOW_ENGINE=n8n python -m automation.monitor` para monitorar a pasta. O webhook, as APIs e a interface usam as mesmas portas em loopback. O n8n também precisa da porta 15681 para o runner.
3. Na fila sintética, atualize os registros existentes e reenvie um caso salvo sem alterações. Espere HTTP 200 e um só registro. Com o monitor ativo, inclua mais um PDF fictício e confira se a próxima varredura gera um único registro novo. Para voltar ao Node-RED, encerre todos os serviços, recoloque o binário do Node-RED no `PATH` e inicie com `LEGALFLOW_ENGINE=node-red`.

For a repeatable rollback test, stop any running instances, put both binaries on `PATH`, build the UI and run `python -m automation.check_switch`. This test uses a temporary folder and database, switches Node-RED → n8n → Node-RED and checks receipt replay, evidence and case counts.

Para repetir o teste de reversão, encerre as instâncias em execução, deixe os dois binários no `PATH`, compile a interface e execute `python -m automation.check_switch`. O teste usa uma pasta e um banco temporários, alterna Node-RED → n8n → Node-RED e confere reenvios, evidências e contagens de casos. [Código do teste](check_switch.py).

### What survived the switch · O que a troca preservou

The local test ran Node-RED 5.0.12 → n8n 2.50.18 → Node-RED 5.0.12 with one synthetic SQLite database. A referral recorded before rollback kept its four excerpts on pages 1, 1, 2 and 3 and its review flag. Both engines returned HTTP 200 for a matching retry and HTTP 409 for the older submission without that decision. The queue ended with three distinct PDFs. A corrupt file was flagged separately. A second monitor was refused. This checks the LegalFlow workflows only.

No ensaio local, o mesmo banco sintético passou por Node-RED 5.0.12 → n8n 2.50.18 → Node-RED 5.0.12. O encaminhamento registrado antes da reversão manteve os quatro trechos das páginas 1, 1, 2 e 3 e o alerta de revisão. Os dois motores devolveram HTTP 200 ao repetir o envio confirmado e HTTP 409 ao receber a versão antiga sem a decisão. A fila terminou com três PDFs distintos. O arquivo corrompido foi sinalizado à parte. O sistema recusou um segundo monitor. O ensaio cobre os fluxos do LegalFlow.


## Reader rollback / Reversão do leitor

Stop the monitor before upgrading. Keep a private copy of the previous build, a consistent SQLite backup and a backup of the closed browser profile. On rollback keep new records separately, restore matching code and database and use a separate browser profile or the earlier backup. The old parser rejects v8.2 entries. Do not reset history or overwrite newer records. Exported JSON covers loaded cases only.

Pare o monitor antes de atualizar. Preserve em local privado a instalação anterior, uma cópia consistente do SQLite e o perfil do navegador fechado. Para reverter, guarde separadamente os registros novos, restaure o código e o banco correspondentes e abra um perfil separado ou a cópia anterior. O leitor antigo rejeita entradas v8.2. Evite reiniciar o histórico ou sobrescrever os registros novos. O JSON exportado cobre apenas os casos carregados.
