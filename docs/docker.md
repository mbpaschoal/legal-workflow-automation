# Demonstração local / Local demo

Use Docker Engine with Compose v2 on Linux, or an existing compatible setup. Docker Desktop is optional. The demonstration requires no account, API key or paid inference. The first build downloads public packages and base images. Use only fictional data.

Use Docker Engine com Compose v2 no Linux ou uma instalação compatível já disponível. O primeiro build baixa pacotes e imagens públicas. A demonstração dispensa chaves e serviços de inferência. Use apenas dados fictícios.

```sh
docker compose build --no-cache
docker compose up -d --wait
docker compose exec -T demo python -m src.legalflow --db /data/legalflow.sqlite3
docker compose up -d --force-recreate --wait
docker compose exec -T demo python -m src.legalflow --db /data/legalflow.sqlite3
```

Open [LegalFlow AI](http://127.0.0.1:8726/) and choose **Home → Full review**. The CLI prints priority IDs 1 and 3 in that order. Its SQLite file lives on the demo-data volume. The sample API uses an in-memory database per request. Browser reviews stay in the current browser profile and origin. The [automated folder and Node-RED](../automation/README.md) are separate local features. Stop with `docker compose down` to keep the volume. Do not publish this unauthenticated service.

Abra o [LegalFlow AI](http://127.0.0.1:8726/) e escolha **Início → Conferência completa**. A linha de comando retorna os casos 1 e 3 nessa ordem. O arquivo SQLite fica no volume demo-data. A API recria os exemplos em memória a cada requisição. O histórico de revisão pertence ao perfil do navegador e ao endereço atual. A [pasta automática e o Node-RED](../automation/README.md) têm instalação separada. Pare com `docker compose down` para manter o volume. O serviço local não tem autenticação. Mantenha-o restrito à máquina.

[Clean demo](../.github/workflows/clean-demo.yml) checks the exact commit in a fresh Linux runner, including the stored row count before replay. Digests pin the base images. Python dependencies can resolve new transitive versions. A successful test establishes functional behavior for that run only.

A verificação no Linux testa o commit indicado e confere o banco antes de reprocessar. Os identificadores das imagens são fixos. Dependências indiretas do Python podem mudar. O teste avalia funcionamento, sem garantir imagens idênticas byte a byte.
