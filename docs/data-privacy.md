# Data lifecycle · Ciclo de vida dos dados

| Location / Local | Retention and cleanup / Retenção e limpeza |
|---|---|
| Browser / Navegador | The PDF stays in session memory. Review keys, actions, times and amounts can persist in local storage. Clear site data to erase local history. / O PDF fica na memória da sessão. Chaves, ações, horários e valores podem persistir no navegador. Limpe os dados do site para apagar o histórico local. |
| Manual delivery / Envio manual | The local workflow receives the file digest, page count, findings and decisions. The original PDF and filename stay out of this submission. / O fluxo recebe o resumo criptográfico, a contagem de páginas, os achados e as decisões. O envio exclui o PDF original e o nome. |
| Monitored folder / Pasta monitorada | Original files remain until removed by the operator. Failed filenames may appear locally. / Os originais ficam até a remoção pelo operador. Nomes de arquivos com falha podem aparecer localmente. |
| SQLite | Excerpts, page references and decisions persist across restarts. Browser reset does not clear them. / Trechos, páginas e decisões persistem após reiniciar. Limpar o navegador não limpa o banco. |
| JSON and backups / JSON e backups | Exports may include filenames and excerpts. Manage downloads and backup copies separately. / Exportações podem incluir nomes e trechos. Gerencie downloads e cópias separadamente. |

Use a separate test directory and database. No automatic expiration is configured. To retire a disposable run, stop the monitor, verify the dedicated paths and remove only the authorized test files, database and associated copies. Files left in the inbox may be processed again. Keep all of these artifacts out of Git.

Use pasta e banco exclusivos para testes. Não há expiração automática. Para descartar um ensaio, pare o monitor, confira os caminhos dedicados e remova apenas arquivos de teste, banco e cópias autorizados. Arquivos mantidos na pasta podem ser processados novamente. Mantenha esses artefatos fora do Git.

[Review storage · Histórico](../ui/history.ts) · [Inbox · Pasta](../src/inbox.py) · [Policy · Política](../SECURITY.md)

## v16 · Piloto simulado / Simulated pilot

A tela do piloto usa apenas exemplos fictícios e parâmetros numéricos em memória. Trocar de papel não autentica uma pessoa. O resumo JSON é salvo no dispositivo, inclui premissas e decisões e fica fora do alcance do botão Reiniciar. Não envie documentos reais. O fluxo de revisão de PDFs e o histórico do navegador são separados do piloto. Rotas do mesmo domínio não fornecem isolamento de segurança.

The pilot uses synthetic inputs and in-memory numerical assumptions. Switching roles is a simulation. A downloaded report includes assumptions and decisions. Delete that file separately when finished. The browser history used by the separate PDF review flow is unaffected. The static host serves assets and may log ordinary requests. No real files should be used. Local SQLite files and backups require separate operator-controlled deletion.
