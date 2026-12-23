# OCR v10.0 · Digitalizações municipais

[English](#english) · [Protocolo](PROTOCOL.md) · [Contagens por campo](results.json) · [Créditos](../../CREDITS.md)

Testamos a primeira página física de **39 PDFs reais** de sete municípios em cada navegador. São atos públicos e diários com impressão fraca, carimbos, colunas e marcas de digitalização. Os arquivos foram usados como publicados, sem degradar as imagens. Não são petições. Não estimamos a precisão em processos judiciais.

O teste procura cada alvo visual na segunda leitura da página, preservando dígitos e pontuação. Falhas de acesso são apresentadas em separado. Uma página em branco com OCR disponível continua no denominador. Uma frase encontrada não comprova que foi atribuída ao ato correto em um diário com várias colunas.

| Grupo | PDFs com OCR antes | Chromium v9.9 → v10.0 | WebKit v9.9 → v10.0 |
|---|---:|---:|---:|
| Ajuste | 10 | 26 → 29 de 36 | 24 → 28 de 36 |
| Outros municípios | 7 | 10 → 11 de 23 | 10 → 11 de 23 |
| Outro ano | 3 | 8 → 9 de 12 | 6 → 7 de 12 |
| Reserva posterior | 12 | 36 → 36 de 45 | 35 → 35 de 45 |
| Total pareado | 32 | 80 → 85 de 116 | 75 → 81 de 116 |

Nenhum alvo pareado previamente encontrado foi perdido. A reserva posterior teve **10/12 e 11/12 valores**, **9/9 e 8/9 datas**, respectivamente. Persistem erros mesmo quando os dois textos concordam. Verifique a imagem antes de usar qualquer campo.

- **Acesso.** Mais sete páginas tinham apenas a marca “Scanned by CamScanner” selecionável. O botão passou a aparecer nas sete. Encontramos 6/19 e 8/19 alvos nas cinco de ajuste e 6/6 em ambos os navegadores nas duas de outros municípios.
- **Imagem.** Uma página de Juína revelou a falta do decodificador JBIG2. Após a correção, recuperamos um dos três alvos. Os dois controles adicionais de Santa Luzia, com texto selecionável, voltaram a exibir a imagem. Eles ficam fora dos 39 PDFs.
- **Conferência.** A releitura de um cabeçalho só substitui a comparação inteira após verificações de campos sensíveis. Uma nova pista visual sinalizou duas quantias erradas repetidas pelos dois motores. A regra verifica apenas terminações redondas como “mil reais” entre parênteses. Não interpreta todo o extenso, não corrige o valor e pode deixar passar divergências.
- **Privacidade.** As leituras foram feitas em servidor local com tráfego restrito. Os PDFs, os trechos e os gabaritos individuais ficam fora do repositório. O comparador permite repetir o método com dados próprios. Os resultados agregados não permitem reconstruir a auditoria original.

## English

We evaluated page one of 39 original municipal scans from seven towns, once per browser. These public acts and gazettes are not court filings. The table counts visual targets found in the comparison transcript, in development, other municipalities, a different year and a subsequent holdout. Among 32 pages with an existing OCR entry point, Chromium improved from 80 to 85 of 116 targets and WebKit from 75 to 81. The last 12 unseen pages showed **no net improvement** at 36/45 and 35/45. On those pages Chromium found 10/12 amounts and 9/9 dates, WebKit 11/12 and 8/9.

Seven more pages with only a selectable scanner footer became accessible, yielding 12/25 and 14/25 targets separately. The local JBIG2 decoder restored one blank page and two additional rendering controls outside the OCR sample. A guarded retry can recover a law heading. A review cue flags some incompatible round endings in adjacent written amounts, including two observed errors shared by both passes. No amount is rewritten. Check the original even when both readings agree. Only aggregate results are distributed. See the [method](PROTOCOL.md) and [scorer](paired_real.py) for evaluation with your own inputs.
