# Conferência de imagens · Image review

[Desktop](ocr-desktop.png) · [Celular · Mobile](ocr-mobile.png) · [Créditos · Credits](../CREDITS.md)

[v6.7 · Leituras comparadas / Paired readings](../evaluation/ocr67/README.md)

A segunda leitura tenta alinhar o texto, ajustar o contraste e reduzir a interferência de carimbos coloridos. Se houver divergência, compare as duas versões com a imagem. O filtro pode remover letras. Se a segunda leitura falhar, confira a primeira manualmente. A coincidência das duas também exige conferência.

The second pass attempts deskew, contrast adjustment and color suppression. Compare both versions against the image when they differ. Filtering can remove letters. Check the first reading manually if the second fails. Agreement also requires review.

## Português

Em **Início → Leitura de imagem**, escolha **Conferir com OCR · Página 2** e **Ler imagem com OCR**. Compare a foto com a transcrição. O anexo fictício retifica R$ 4.740,00 para R$ 1.480,75 e diz que a defesa **não** requer tutela de urgência. Uma única palavra pode mudar a interpretação.

O reconhecimento óptico de caracteres (OCR) tenta ler uma página sem texto selecionável. O primeiro uso busca o programa e o modelo de português no próprio site. A leitura acontece no navegador. Ao fechar, a transcrição sai da tela e é descartada pelo aplicativo. Ela não entra na análise, fila, exportação ou automação de pasta. A aprovação continua bloqueada. Se faltar texto ou a leitura falhar, confira o original e encaminhe para revisão. Use apenas documentos fictícios na demonstração.

No teste de desenvolvimento, a página 158 de um documento conhecido de 244 páginas tinha duas fotografias. Antes da leitura, selecionamos dez trechos distintos, incluindo horários e títulos. Quatro apareceram na leitura inicial e dez após ajuste local de contraste. A comparação ignorou maiúsculas e espaços repetidos. A mesma página orientou o ajuste. Não medimos a exatidão da página inteira nem o desempenho em documentos inéditos.

## English

Choose **Home → Image reading → Check with OCR · Page 2 → Read image with OCR**. Compare the original with the Portuguese transcript. The synthetic attachment changes the amount from R$ 4.740,00 to R$ 1.480,75. The word **não** negates the request for urgent relief.

Optical character recognition runs on one image-only page at a time in the browser. First use downloads the engine and Portuguese model from the same site. Closing the viewer discards the transcript. It stays out of analysis, export, queue and folder processing. Approval remains blocked. Check the original manually, especially if recognition fails or omits text. Use synthetic documents only.

On page 158 of a known 244-page document, initial OCR recovered four of ten preselected distinct strings across two photographs. Local contrast adjustment recovered all ten on that same page, ignoring case and repeated whitespace. This development check measures neither whole-page accuracy nor generalization.

## Reprodução · Reproduction

Use Chrome and Playwright with a running build. Run `node evaluation/ocr.cjs http://127.0.0.1:5173/` with the actual app URL. The offline check starts after the page is open and the assets have loaded once. A fresh offline launch is outside this test.

[Interface](../ui/PdfTools.tsx) · [Recursos · Assets](../ui/ocr.ts) · [Worker](../ui/ocr.worker.ts) · [Teste · Test](../evaluation/ocr.cjs)
