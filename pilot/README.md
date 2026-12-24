# Operação local · Local operation

## Português

No [piloto v16.3](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot), comece como Analista. Se o envio parar antes de gravar, dois registros ficam salvos. Se a confirmação se perder depois da gravação, os três estão salvos. Reenvie para recuperar o registro ou a confirmação. Troque para Advogado e confira o pedido de U-01 na página 2. O precedente de P-02 na página 3 pertence a outro processo. Corrija a prioridade e decida se vale ampliar o lote.

O navegador mantém os dados fictícios em memória. O motor v16 em Python e SQLite roda separadamente e exige Python 3.12 ou superior. Na raiz do repositório, execute em um diretório temporário privado.

```sh
DIR=$(mktemp -d)
python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
python3 -B -m pilot.demo read "$DIR/demo.sqlite"
python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
python3 -B -m unittest pilot.test_ledger pilot.test_challenge pilot.test_integration
```

A segunda execução reutiliza as chaves das operações. O histórico permanece com 17 eventos. O [ledger](ledger.py) registra documentos, versões, vínculos e revisões por papel simulado. A [integração](integration.py) testa reenvio, correção humana e recuperação por cópia SQLite. A cópia restaurada fica isolada até ser comparada com a origem preservada. O operador controla os arquivos e escolhe os papéis fictícios. A proteção do arquivo depende do ambiente local. Use apenas dados sintéticos.

## English

In the [v16.3 browser pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot-en), start as the Analyst. If delivery stops before saving, two records remain. If the acknowledgement is lost after saving, all three records are there. Retry to recover the missing record or confirmation. Switch to Lawyer and check the request in U-01 on page 2. P-02 cites a precedent on page 3 from another case. Correct the priority and decide whether to expand the batch.

The browser holds fictional data in memory. The v16 Python and SQLite engine runs separately and requires Python 3.12 or later. From the repository root, run the commands above in a private temporary directory. Running the seed again reuses the operation keys. The history stays at 17 events.

The [ledger](ledger.py) records documents, versions, links and reviews under simulated roles. The [integration](integration.py) tests retry, human correction and SQLite backup recovery. A restored copy stays isolated until it is checked against the surviving source. The operator controls the files and selects fictional roles. File protection depends on the local environment. Use synthetic data only.

## Referências · References

[Credits and licenses](../CREDITS.md) · [Evaluation](../evaluation/v16/README.md). W3C [PROV-DM](https://www.w3.org/TR/2013/REC-prov-dm-20130430/) informed provenance, [WCAG 2.2](https://www.w3.org/TR/WCAG22/) informed interaction checks, and [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0) informed authorization checks. [SQLite Backup](https://www.sqlite.org/backup.html) and [NIST SP 800-34 Rev. 1](https://csrc.nist.gov/pubs/sp/800/34/r1/final) informed recovery. [Green Book 2026](https://www.gov.uk/government/publications/the-green-book--2/the-green-book-2026) informed sensitivity analysis. [CLOC Core 12](https://cloc.org/cloc-core-12/) informed the legal operations context. These references guide the example. No certification is claimed.
