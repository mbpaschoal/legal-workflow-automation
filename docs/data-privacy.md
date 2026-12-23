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

## v16.1 · O que fica no dispositivo? / What stays on your device?

Use apenas exemplos fictícios. O piloto mantém os dados na memória da aba. Trocar de papel não confirma sua identidade. Reiniciar limpa o cenário, mas preserva o histórico da ferramenta de revisão de PDFs. Se você baixar o resumo JSON, apague o arquivo separadamente. Ele contém as premissas e a decisão.

O site recebe pedidos de arquivos estáticos e pode registrar esses acessos. Caminhos diferentes no mesmo domínio não isolam dados. Na instalação local, quem opera o sistema precisa excluir separadamente os arquivos SQLite e as cópias de segurança.

Use fictional examples only. The pilot keeps its state in the current tab’s memory. Switching roles does not verify your identity. Reset clears the scenario and leaves the PDF review history intact. If you download a JSON summary, delete it separately. It contains your assumptions and decision.

The host may log requests for static files. Different paths on the same domain do not isolate data. In a local installation, the operator must remove SQLite files and backups separately.
