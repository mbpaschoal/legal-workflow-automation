# LegalFlow AI v8.0 · Conferência completa / Full review

[Abrir demonstração](https://mbpaschoal.github.io/legal-workflow-automation/) · [PDF fictício](../../ui/public/conferencia-demo.pdf) · [Revisão](../../docs/v8-review-1380.png) · [Alertas](../../docs/v8-checks-390.png) · [Cobertura](../../docs/v8-coverage-1380.png) · [Histórico](../../docs/v8-audit-390.png)

## Como usar

1. Em **Início → Conferência completa**, abra **Quem pede ou menciona a tutela?**. O texto relata um pedido do autor, registra oposição e traz um pedido da defesa na página 2. Selecione o trecho para ir à evidência. O botão de página abre a fonte.
2. Selecione **Conferir com OCR · Página 3 → Ler imagem com OCR**. O recibo fictício contém dois erros intencionais, 31/02/2026 e R$ 7,618,05. Confira a imagem mesmo quando as leituras coincidirem. O produto alerta sem corrigir o texto. A leitura pode variar conforme o navegador.
3. Feche o diálogo e escolha **Encaminhar para análise**. O documento incompleto exige revisão. Digitar um valor não libera a aprovação. A demonstração registra a decisão neste navegador, sem enviar para uma pessoa ou sistema externo.
4. Em **Visão geral**, veja quantos casos elegíveis carregados têm decisão vigente. O denominador inclui exemplos e PDFs desta sessão com prioridade definida. A fila do banco local fica separada. **Histórico** inclui também casos já fechados. Desfazer mantém o evento anterior, retira a decisão em vigor e devolve o caso à revisão. Excluir ou reiniciar pode apagar o histórico local. Ele não é um registro imutável.
5. Reabra o mesmo arquivo e exporte o JSON. O arquivo inclui nomes, evidências textuais nativas e histórico dos casos carregados. As transcrições de OCR, alertas e o perfil consultivo ficam fora. Use apenas documentos fictícios.

## Evidência e limitações

| Etapa | Resultado observado |
|---|---|
| 6.8–6.9 | Calendário e quantias BR, comparação de campos com contexto textual único e presença de “não”. Os três erros concordantes de moeda da [v6.7](../ocr67/README.md) geraram alertas. A interface apresenta até seis avisos por página. |
| 7.0 | [51 casos independentes](gold.json) com [resultados](results.json). Cinco urgências detectadas em cinco, mais um falso positivo. Seis valores corretos e 18 abstenções esperadas. |
| 7.1–7.2 | Perfil esperado em 24/24 textos, incluindo cinco indeterminados. Busca títulos explícitos nas primeiras 16 linhas não vazias da página 1. Os grupos de tutela reutilizam a voz e a posição identificadas em cada trecho. |
| 7.3–7.5 | Navegação até o trecho, indicadores por chave única e contagem de eventos separados das decisões vigentes. Os dados do navegador e da fila persistente têm escopos diferentes. |
| 8.0 | Jornada de três páginas em PT/EN com teclado, reabertura, desfazimento e exportação. Testes locais separados do leitor de pasta, Node-RED e SQLite com dados sintéticos. |

**Dois desacordos ficaram registrados.** A regra nativa v6.3 priorizou um pedido narrado em decisão judicial. A interface orienta conferir o contexto quando encontra título de decisão e pedido, sem reescrever a prioridade. O detector identificou a perda de “não” num pedido administrativo de planilha. O gabarito considera a frase alheia ao escopo jurídico. Mantivemos o alerta literal. Os tipos de aviso coincidiram com a referência em 26/27 pares de texto. Esses pares simulam saídas de OCR. A jornada do recibo usa OCR real. Os resultados não estimam precisão em processos reais.

As regras cobrem datas numéricas com barras e valores com R$ e centavos. Uma data plausível incorreta pode escapar. Rótulos repetidos, ausências e mudanças de redação podem impedir a comparação. Nenhum aviso valida automaticamente um campo. O limite por leitura é de 64 mil unidades UTF-16. O motor executa localmente e a transcrição é descartada ao fechar.

## English

Choose **Home → Full review**. Open the relief summary, jump to the defense’s own request and compare it with the source. Run OCR on page 3 and inspect the deliberately invalid date and amount. Close the viewer, refer the case, then check **Overview** and **History**. Reopening identical bytes selects the same case. Undo keeps the earlier event. Browser history can be deleted. The demo does not notify an external reviewer. JSON exports include native evidence and filenames but exclude OCR text, warnings and the advisory profile.

The independent synthetic set had 24 documents and 27 simulated OCR pairs. All 24 heading classes matched, including five unknowns. All five urgent cases were detected, with one false positive from reported speech in a ruling. Six amounts and 18 expected abstentions matched. Warning types matched on 26/27 pairs. A missing negative in an administrative request triggered a literal warning outside the reference scope. The native priority rule remains unchanged. The separate three-page browser test uses real OCR. Results do not establish real-world accuracy.

## Reproduction

Use Node 24 with Chrome, WebKit and Playwright. From the repository root run the following against a running local build. At commit cf1177a strict mode exits with status 1 on the two documented differences. [v8.1](../v81/README.md) corrects both on this known set. The reference hash is checked before scoring.

```sh
node --test ui/*.test.mjs
python -m unittest discover -s tests
node evaluation/v8/evaluate.mjs
node evaluation/v8/evaluate.mjs --strict
node evaluation/v8/journey.cjs http://127.0.0.1:18168/ chrome
node evaluation/v8/journey.cjs http://127.0.0.1:18168/ webkit
node evaluation/ocr67/edge.cjs http://127.0.0.1:18168/
```

[Checks](../../ui/ocrChecks.ts) · [Profile](../../ui/documentProfile.ts) · [Metrics](../../ui/reviewStats.ts) · [Sample generator](sample.py) · [Credits](../../CREDITS.md)
