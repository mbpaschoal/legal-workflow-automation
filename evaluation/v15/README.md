# v15 · Dossiê e histórico / Case file and history

**No navegador**, abra Dossiê. Compare a inicial na página 2 com a liminar na página 1. A suspensão provisória trata de cobranças futuras. A restituição de R$ 900 aparece na sentença, página 4. A autora pediu R$ 1.200. Os R$ 300 impugnados reaparecem no recurso. Não some as quantias. Selecione o comprovante e vincule a peça. Registre a conferência e desvincule-a para ver a revisão voltar a pendente. O histórico da prévia dura até a recarga. Só há exemplos fictícios.

**No módulo local**, execute com Python 3.12 na raiz. Os comandos abaixo criam um diretório temporário novo. O terceiro comando repete os mesmos eventos. O exemplo tem 17 eventos, inclusive decisão de conferência da inicial, desvinculação e novo vínculo. A tela é independente do banco e ilustra as mesmas sete peças. A marcação do dossiê na tela e a revisão de uma versão de documento no banco têm escopos distintos.

    DIR=$(mktemp -d)
    python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
    python3 -B -m pilot.demo read "$DIR/demo.sqlite"
    python3 -B -m pilot.demo seed "$DIR/demo.sqlite"
    python3 -B -m unittest pilot.test_ledger pilot.test_challenge

O banco mantém o histórico por organização, processo, documento e versão. Cada ação tem responsável fictício e revisão esperada. Repetir a mesma operação devolve a resposta original. Outra ação com a mesma chave ou uma revisão vencida exige investigação. A lista de tipos faltantes não detecta comprovantes adicionais mencionados em texto. A existência de valores diferentes orienta a revisão, sem resolver divergências jurídicas. O arquivo SQLite fica sob controle de quem executa o exemplo. Use apenas dados sintéticos em diretório privado, fora de pastas sincronizadas.

## English

Open **Case file**. Compare the claim on page 2 with the provisional order on page 1. The BRL 900 refund comes from the judgment on page 4. The BRL 300 difference is disputed on appeal. Link the receipt, record your review, then unlink it. The preview requires a fresh review. It keeps only in-memory synthetic state until reload.

The separate Python 3.12 example above stores seven filings in SQLite. Repeat the seed command to verify that the event count stays at 17. The database reviews individual versions, while the browser exercise reviews a set of links. Missing document types do not identify every missing attachment. Fixed actor IDs simulate authorization rules. Anyone controlling the machine and database can select an actor. No deployed authentication or production security is implied. Never use real files.

[Ledger](../../pilot/ledger.py) · [Independent checks](../../pilot/test_challenge.py) · [Browser journey](journey.cjs) · [Credits](../../CREDITS.md)

[Desktop](../../docs/dossier-1280.png) · [Celular / Mobile](../../docs/dossier-390.png). Browser regression checked all three amounts on one line each, including the 320 px and 390 px mobile layouts in both languages. Twelve journeys in Chromium and WebKit. With Playwright installed, run against a local static build.

    node evaluation/v15/journey.cjs http://127.0.0.1:19711/build15d/dist/
    python3 -B -m unittest pilot.test_demo

The last test requires Node 24 for cross-checking source text shared with the UI. It reopens a temporary database and repeats the 17 operations.
