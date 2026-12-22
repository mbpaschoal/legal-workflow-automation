# Local n8n intake · Recepção local

**Synthetic data only.** This unauthenticated exercise runs on loopback, outside GitHub Pages. It accepts one pre-labelled JSON case, not a PDF or a browser export. Use a dedicated database. Never expose these ports.

**Somente dados sintéticos.** O fluxo local não tem autenticação. Mantenha as portas restritas ao computador. Envie um caso em JSON com evidências já classificadas. O webhook não recebe PDFs nem a exportação do navegador. Use um banco exclusivo.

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
