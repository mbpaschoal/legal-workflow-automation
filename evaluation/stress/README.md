# Stress test da leitura · 22/12/2026

[v8.2 · 36/36 na regressão conhecida / 36 of 36 known cases](../v82/README.md) · ST-27 e ST-33 agora exigem confirmação dos valores identificados.

A v6 manteve 34/36 acertos conjuntos. O lote e o Chrome coincidiram em prioridade, valor, alerta e evidências. A [saída v6](observed-v6.json) conserva os separadores originais das citações. ST-27 e ST-33 ainda exigem leitura humana.

A v5 reproduziu a saída v4 nos 36 exemplos, inclusive os dois valores em aberto. Chrome e lote coincidiram em prioridade, valor, alerta e evidências. [Avaliação complementar](../HOLDOUT.md).

## Leitor v4

[Resultados por PDF e evidências](observed-v4.json) · [Gabarito original](gold.json)

| Casos difíceis | v3 | v4 |
|---|---:|---:|
| Prioridade correta | 15/30 | 30/30 |
| Valor ou abstenção conforme gabarito | 23/30 | 28/30 |
| Ambos corretos | 8/30 | 28/30 |
| Erro sem aviso de confiança limitada | 7 | 0 |

A v4 manteve os seis controles. O Chrome e a fila local coincidiram em prioridade, valor, alerta e evidências nos 36 PDFs. O leitor deixou em aberto o valor escrito apenas por extenso em [ST-27](pdfs/ST-27.pdf) e a retificação em [ST-33](pdfs/ST-33.pdf). Ambos exigem revisão. Uma abstenção só conta como acerto se o gabarito também exigir que o valor fique em branco.

Os exemplos orientaram os ajustes. O teste mede regressão, sem estimar precisão em documentos inéditos. Compare a saída do comando abaixo com `observed-v4.json`. A tabela detalhada no fim desta página preserva a medição original.

**English** · Both fields matched in 28 of 30 known difficult cases and all six controls. Two expected amounts were left blank and flagged. Browser and batch results agreed on all 36 PDFs. This is a regression test on development examples.

## Histórico do leitor v3

**O leitor acertou prioridade e valor em 8 de 30 casos difíceis e nos 6 controles.** Sete erros receberam a classificação de confiança direta. Confira o original mesmo quando o sistema identifica pedido e quantia.

[PDFs fictícios](pdfs/) · [Gabarito](gold.json) · [Saída com evidências](observed.json) · [Leitor avaliado](https://github.com/mbpaschoal/legal-workflow-automation/tree/d64d374)

| Grupo | Prioridade | Valor ou abstenção | Ambos | Erros sem alerta de confiança limitada |
|---|---:|---:|---:|---:|
| Controles | 6/6 | 6/6 | 6/6 | 0 |
| Palavras truncadas, abreviações e informalidade | 0/6 | 6/6 | 0/6 | 0 |
| Estrutura e quebras | 3/6 | 5/6 | 2/6 | 0 |
| Negação, relato, retirada e contexto | 0/6 | 6/6 | 0/6 | 4 |
| Quantias | 12/12 | 6/12 | 6/12 | 3 |
| **Difíceis** | **15/30** | **23/30** | **8/30** | **7** |

## Risco para quem revisa

- Entre os 26 pedidos atuais dos casos difíceis, 15 entraram como prioritários e 11 ficaram na fila comum. Todos os quatro casos difíceis sem pedido atual geraram falso alerta. O conjunto foi escolhido para provocar falhas. Quatro negativos são insuficientes para estimar a taxa real.
- Dos sete erros de valor, quatro ficaram indeterminados e três exibiram quantias indevidas. Em [ST-31](pdfs/ST-31.pdf), letras no lugar de zeros levaram à leitura de R$ 8,00. Em [ST-33](pdfs/ST-33.pdf), a retificação de R$ 8 mil para R$ 18 mil passou despercebida. Em [ST-34](pdfs/ST-34.pdf), a divergência por extenso está na página seguinte.
- Em [ST-21](pdfs/ST-21.pdf), a parte retira o pedido. Em [ST-23](pdfs/ST-23.pdf), nega outro pedido e mantém a urgência. São erros em direções opostas. Remover todas as negações da regra não resolve o problema.

## Protocolo

36 peças curtas simuladas, 42 páginas, geradas com texto selecionável. Os erros de OCR são caracteres trocados de propósito. A leitura de imagens ficou fora deste teste. Os seis controles têm uma redação mais direta. O gabarito foi preparado antes da leitura e não teve revisão independente. P1 indica pedido de medida imediata do autor ainda vigente, mesmo quando redigido informalmente. P2 cobre as demais situações. O valor segue a última retificação inequívoca. Diante de ambiguidade, ausência ou conflito sem solução, espera-se abstenção.

O teste chamou diretamente o mesmo processamento de pasta usado pelo n8n em um banco temporário. O relógio do n8n ficou fora da medição. Os 36 PDFs foram recebidos em quatro lotes. Chrome 159 e Node 24 coincidiram em prioridade, valor, sinal de revisão, quantidade de páginas e evidências. Essa concordância mede consistência entre os leitores. Os dois compartilham as mesmas regras. Os acertos na tabela exigem a classificação e o valor esperados, sem pontuar a localização de cada evidência.

Na raiz, com o ambiente Python e as dependências da interface instaladas, use Node 24 e execute:

```sh
python -m evaluation.stress.run > /tmp/legalflow-stress.json
```

Para reconstruir os arquivos, rode `python evaluation/stress/fixtures.py` com ReportLab 4.4.10. Mantenha o gabarito e a saída inicial para comparação. Ajustes nesses exemplos exigem outra amostra inédita para medir generalização.

**English summary.** Both targets matched on 8 of 30 deliberately difficult synthetic cases and all six controls. Eleven urgent requests were missed. Four false alerts and three incorrect amounts lacked a limited-confidence warning. These are curated failure probes. They do not estimate performance on incoming petitions.

## Resultado por PDF

Valores em reais. Um traço indica que o valor deve ficar ou ficou indeterminado. A coluna de aviso indica confiança limitada na extração original.

| PDF | Desafio | Prioridade esperada → obtida | Valor esperado → obtido | Aviso | Ambos corretos |
|---|---|---|---|---|---|
| [ST-01](pdfs/ST-01.pdf) | pedido claro | P1 → P1 | 8000,00 → 8000,00 | Não | Sim |
| [ST-02](pdfs/ST-02.pdf) | negativa clara | P2 → P2 | 8000,00 → 8000,00 | Sim | Sim |
| [ST-03](pdfs/ST-03.pdf) | precedente | P2 → P2 | 8000,00 → 8000,00 | Sim | Sim |
| [ST-04](pdfs/ST-04.pdf) | decisão transcrita | P2 → P2 | 8000,00 → 8000,00 | Sim | Sim |
| [ST-05](pdfs/ST-05.pdf) | ausência de valor | P1 → P1 | — → — | Sim | Sim |
| [ST-06](pdfs/ST-06.pdf) | valores conflitantes | P1 → P1 | — → — | Sim | Sim |
| [ST-07](pdfs/ST-07.pdf) | erro no verbo | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-08](pdfs/ST-08.pdf) | sigla e abreviação | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-09](pdfs/ST-09.pdf) | palavra partida | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-10](pdfs/ST-10.pdf) | letras separadas | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-11](pdfs/ST-11.pdf) | OCR simulado | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-12](pdfs/ST-12.pdf) | linguagem informal | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-13](pdfs/ST-13.pdf) | verbo na página anterior | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-14](pdfs/ST-14.pdf) | pedido fragmentado | P1 → P1 | 8000,00 → 8000,00 | Não | Sim |
| [ST-15](pdfs/ST-15.pdf) | artigo e rodapé | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-16](pdfs/ST-16.pdf) | título e item | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-17](pdfs/ST-17.pdf) | valor noutra página | P1 → P1 | 8000,00 → — | Sim | Não |
| [ST-18](pdfs/ST-18.pdf) | valor em linhas | P1 → P1 | 8000,00 → 8000,00 | Não | Sim |
| [ST-19](pdfs/ST-19.pdf) | negativa posterior | P2 → P1 | 8000,00 → 8000,00 | Não | Não |
| [ST-20](pdfs/ST-20.pdf) | apenas relato | P2 → P1 | 8000,00 → 8000,00 | Não | Não |
| [ST-21](pdfs/ST-21.pdf) | retirada expressa | P2 → P1 | 8000,00 → 8000,00 | Não | Não |
| [ST-22](pdfs/ST-22.pdf) | negação sem acento | P2 → P1 | 8000,00 → 8000,00 | Não | Não |
| [ST-23](pdfs/ST-23.pdf) | negação de outro pedido | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-24](pdfs/ST-24.pdf) | precedente e pedido juntos | P1 → P2 | 8000,00 → 8000,00 | Sim | Não |
| [ST-25](pdfs/ST-25.pdf) | abreviação | P1 → P1 | 8000,00 → — | Sim | Não |
| [ST-26](pdfs/ST-26.pdf) | sem símbolo | P1 → P1 | 8000,00 → — | Sim | Não |
| [ST-27](pdfs/ST-27.pdf) | somente extenso | P1 → P1 | 8000,00 → — | Sim | Não |
| [ST-28](pdfs/ST-28.pdf) | dígitos contra extenso | P1 → P1 | — → — | Sim | Sim |
| [ST-29](pdfs/ST-29.pdf) | multa e valor | P1 → P1 | 8000,00 → 8000,00 | Não | Sim |
| [ST-30](pdfs/ST-30.pdf) | honorários sem valor | P1 → P1 | — → — | Sim | Sim |
| [ST-31](pdfs/ST-31.pdf) | OCR ilegível | P1 → P1 | — → 8,00 | Não | Não |
| [ST-32](pdfs/ST-32.pdf) | decimais e milhar | P1 → P1 | 8000,09 → 8000,09 | Não | Sim |
| [ST-33](pdfs/ST-33.pdf) | retificação | P1 → P1 | 18000,00 → 8000,00 | Não | Não |
| [ST-34](pdfs/ST-34.pdf) | extenso na página seguinte | P1 → P1 | — → 8000,00 | Não | Não |
| [ST-35](pdfs/ST-35.pdf) | duas alternativas | P1 → P1 | — → — | Sim | Sim |
| [ST-36](pdfs/ST-36.pdf) | número truncado | P1 → P1 | — → — | Sim | Sim |
