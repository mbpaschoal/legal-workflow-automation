# Primeiro uso · Getting started

[Abrir LegalFlow AI](https://mbpaschoal.github.io/legal-workflow-automation/) · [Desktop](intro-desktop.png) · [Celular](intro-mobile.png)

Em **Início**, selecione **Analisar a inicial**. Na revisão, abra a página 2 para verificar o pedido urgente. A equipe precisa conferir o documento antes de decidir. Volte a **Início** para comparar outros casos em **Veja na prática**. Use **Visão geral** ou **Fila** para entrar direto na área de trabalho.

On **Home**, select **Review the complaint**. Open page 2 to check the urgent request. Return to **Home** to explore the ten examples under **See it in action**. **Overview** and **Queue** lead directly to the workspace. The sample PDFs are in Portuguese.

[Inicial, contestação, sentença e apelação · Complaint, defense, judgment and appeal](../evaluation/v9/README.md)

### Outros exemplos · Other samples

| Caso fictício · Sample | O que conferir · What to check |
|---|---|
| [Urgência · Urgency](../ui/public/urgencia-demo.pdf) | Pedido na página 2 · Request on page 2 |
| [Valores · Amounts](../ui/public/peticao-demo.pdf) | Divergência entre 1 e 3 · Conflict between pages 1 and 3 |
| [Contestação · Defense](../ui/public/contestacao-demo.pdf) | Relato e pedido próprio · Reported and direct requests |
| [Documento longo · Long document](../ui/public/blocos-demo.pdf) | Páginas 25, 26 e 244 · Pages 25, 26 and 244 |
| [Leitura de imagem · Image reading](../ui/public/leitura-demo.pdf) | [Conferir transcrição da página 2 · Check page 2 transcript](ocr.md) |
| [Conferência completa · Full review](../ui/public/conferencia-demo.pdf) | [Pedidos, recibo e histórico · Requests, receipt and history](../evaluation/v8/README.md) |

O leitor v8.2 preserva o histórico anterior. A interface v9 mantém as revisões v8.2 do mesmo arquivo. Arquivos fictícios são carregados sob demanda. O monitoramento de pasta depende da instalação local. Não use documentos confidenciais.

Reader v8.2 preserves earlier history. The v9 interface keeps v8.2 reviews for identical files. The app fetches sample PDFs on demand. Folder monitoring requires local setup. Use synthetic documents only.

Com Chrome e Playwright disponíveis, execute o [teste de primeiro uso](../evaluation/intro.cjs) na raiz do projeto. With Chrome and Playwright available, run the first-use check from the project root.

```sh
node evaluation/intro.cjs https://mbpaschoal.github.io/legal-workflow-automation/
```
