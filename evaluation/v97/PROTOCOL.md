# OCR · v9.7

Desenvolvimento nos seis casos do lote reserve da v9.6. Variar a escala e o contraste somente na cópia da imagem. Evitar recortes que dupliquem linhas. Preservar primeira leitura, limites e revisão humana.

Congelar o código antes de consultar os resultados da nova reserva de QA. Comparar com 81861b9 por pares em Chromium e WebKit. Usar compare.py da v9.6, com centavos e sinal exatos, data literal única e contagem de controles. Registrar perdas, omissões, falsos positivos e o tempo observado. A reserva de 36 contém 12 separadores degradados, 16 sombras, quatro duplas vírgulas e quatro páginas sem quantia. Se usada para ajuste, separar nova reserva.

## Objetos Git congelados · alternate.ts, ocr.worker.ts e ocrChecks.ts

289bd21b422812c87823b2f75ddb7f90d4d1f70f
22b2115563d8d758e5044dc95945254ebc46b13b
a16fb2313a0bf0845c3aad51406ea37ee75adb61
