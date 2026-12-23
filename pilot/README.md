# Operação local · Local operation

## Português

O piloto no navegador usa estado sintético em memória. O exemplo Python/SQLite é separado e exige Python 3.12 ou superior. Não há serviço de rede ou autenticação real. Execute na raiz do repositório, em diretório temporário privado.

```sh
DIR=$(mktemp -d)
python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
python3 -B -m pilot.demo read "$DIR/demo.sqlite"
python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
python3 -B -m unittest pilot.test_ledger pilot.test_challenge pilot.test_integration
```

O segundo seed reutiliza as chaves das operações. O histórico deve manter 17 eventos. O [ledger](ledger.py) registra documentos, versões, vínculos e revisão por papel fictício. A [integração](integration.py) simula recebimento, reenvio, correção humana de prioridade e recuperação por cópia SQLite. Backups restaurados permanecem isolados até a reconciliação. Não use dados reais. O operador controla os arquivos e pode escolher o papel simulado. Isso não oferece autenticação ou proteção contra alteração pelo proprietário do arquivo.

Para testar no navegador, alterne de analista para advogado, confira a página do pedido, corrija a prioridade, escolha a decisão e exporte. Reiniciar limpa o estado da sessão. A demonstração pública não chama o motor local.

## English

The browser pilot holds synthetic state in memory. The separate Python/SQLite example requires Python 3.12 or later. Run the commands above from the repository root in a private temporary directory. Repeating the seed reuses operation keys and keeps 17 events.

The [ledger](ledger.py) records documents, versions, links and reviews under simulated roles. The [integration](integration.py) exercises intake, retry, human priority correction and SQLite backup recovery. Restored backups remain quarantined until reconciliation. Use synthetic data only. The local operator controls the files and selects simulated actors. There is no deployed authentication or protection against the file owner changing data.

In the browser, switch from analyst to lawyer, verify the request page, correct priority, decide and export. Reset clears session state. The public demo does not call the local engine.

## Referências · References

[Credits and licenses](../CREDITS.md) · [Evaluation](../evaluation/v16/README.md). W3C [PROV-DM](https://www.w3.org/TR/2013/REC-prov-dm-20130430/) informed provenance, [WCAG 2.2](https://www.w3.org/TR/WCAG22/) informed interaction checks, and [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0) informed authorization checks. [SQLite Backup](https://www.sqlite.org/backup.html) and [NIST SP 800-34 Rev. 1](https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final) informed recovery. [Green Book 2026](https://www.gov.uk/government/publications/the-green-book--2/the-green-book-2026) informed sensitivity analysis. [CLOC Core 12](https://cloc.org/cloc-core-12/) informed the legal operations context. These are methodological references. No compliance certification is claimed.
