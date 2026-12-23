# LegalFlow AI v10.5 · Da inicial à conferência do código

[Vídeo em português](v10.5-pt.webm) · [English video](v10.5-en.webm) · [English description](#english) · [Demonstração / Demo](https://mbpaschoal.github.io/legal-workflow-automation/)

Cada gravação dura cerca de 44 segundos, sem áudio, com instruções na tela. Os dois documentos são fictícios. Se o navegador não abrir o WebM, baixe o arquivo ou acompanhe a sequência abaixo.

1. **Início.** Em “Veja na prática”, a pessoa escolhe “Preparar contestação”. O exemplo abre a inicial de duas páginas pela perspectiva da defesa do réu.
2. **Revisão.** A ferramenta destaca um pedido de tutela e o valor da causa. Na página 2, a autora pede a suspensão dos descontos. O valor indicado é R$ 23.500,00. A pessoa abre o trecho destacado e confere a página original. O pedido ainda precisa de análise jurídica.
3. **Segundo documento.** Em uma digitalização separada, a pessoa recorta o código à direita, deixando de fora o número vizinho. Na página 1, escolhe “Selecionar recorte para OCR” e “Ler recorte”.
4. **Divergência.** A primeira leitura mostra `009/32` e o contraste adicional mostra `0097/32`. A opção “Sem ampliação” mostra `009732`. A pessoa volta ao recorte para comparar o traço do 7 e os zeros com a imagem.
5. **Decisão.** A ferramenta preserva as opções e alerta sobre a divergência. Nenhuma opção é aprovada automaticamente. Na [avaliação sintética](../evaluation/v105/README.md), metade dos 24 códigos reservados também apresentou uma opção incorreta em cada navegador.

## English

Each silent recording runs for about 44 seconds with on-screen guidance. The English interface preserves the original Portuguese source text. Both documents are fictional. If WebM playback is unavailable, download the file or follow this description.

1. **Home.** The reviewer opens the complaint example to prepare an answer on behalf of the defendant. The document has two pages.
2. **Review.** The tool flags a request for urgent relief and a claim value. On page 2 the claimant asks to suspend deductions. The stated claim value is R$ 23,500. The reviewer opens the highlighted passage and checks it against the original page. The legal team still needs to assess the request.
3. **Second document.** On page 1 of a separate scan, the reviewer chooses “Select area for OCR”, isolates the code on the right, excludes the neighboring number and chooses “Read crop”.
4. **Disagreement.** The first reading is `009/32` and the additional contrast reading is `0097/32`. “Without upscaling” shows `009732`. The reviewer returns to the crop to check the shape of the 7 and the leading zeros.
5. **Decision.** The tool keeps the alternatives and flags the disagreement. It does not approve a reading. In the [synthetic evaluation](../evaluation/v105/README.md#english), half of the 24 held-out codes also had an incorrect option in each browser.

[Créditos / Credits](../CREDITS.md) · [Código do leitor / Reader](../ui/ocr.worker.ts)
