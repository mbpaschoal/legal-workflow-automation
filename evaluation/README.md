# LegalFlow AI · avaliação de PDFs v1

[Resultados por arquivo](RESULTS.md) · [20 PDFs](pdfs/) · [Gabarito](gold.json) · [Medição inicial](baseline.json) · [Regressão](observed.json)

[Stress test de 36 PDFs](stress/README.md) · truncamentos, contexto, valores ambíguos e falhas sem alerta.

A base contém 38 páginas e 39 evidências em português. São quatro cobranças indevidas, quatro fraudes, três negativações, três revisões contratuais, três empréstimos não contratados e três casos ambíguos. Os textos são excertos fictícios curtos, escritos para sondar o comportamento das regras. Não há petições reais ou reaproveitamento do PDF de demonstração.

## Como interpretar

O gabarito foi definido antes de rodar o leitor. A autoria dos textos e a rotulagem são da mesma origem, sem revisão jurídica independente. O gerador lê somente [documents.json](documents.json). O navegador recebe PDFs e a aplicação compilada. O avaliador compara o JSON exportado com o gabarito em um processo separado.

- P1 corresponde a um pedido atual de tutela a favor da parte. Citação, decisão, negação e oposição à tutela alheia recebem P2 na ausência de pedido próprio. Todos os PDFs passam por conferência humana. O tema de cada caso é um estrato de teste, sem previsão automática.
- Os valores estão em centavos de real. Um montante repetido é válido. Ausência, alternativas ambíguas, conflito ou página sem texto exigem abstenção no valor final. LF-E19 tem uma página propositalmente vazia. Não há teste de OCR.
- Cada evidência exige página, categoria, trecho e centavos quando aplicáveis. A comparação normaliza espaços e Unicode NFC, preserva a pontuação e consome cada ocorrência uma vez. A localização considera só trecho e página. Um trecho localizado não garante interpretação correta.
- Precisão divide acertos por previsões. Cobertura divide acertos pelo total esperado. Um caso integral exige evidências, prioridade, valor, conflito, lista de páginas sem texto e contagem de páginas corretos. O tempo vai da seleção do arquivo à identificação na tela. Reenvio é testado separadamente. Custo de serviços externos de R$ 0, sem cobrança de API. Infraestrutura e tempo humano não foram precificados.

## Erros iniciais e correções

|Caso|Erro|Mudança nas regras|
|---|---|---|
|E04|Ignorou o verbo “postula”|Ampliar verbos e tratar quebra de linha|
|E08|Confundiu oposição à tutela alheia com pedido próprio|Examinar a ação anterior à palavra “tutela”|
|E11|Tratou fundamentação em jurisprudência como transcrição|Distinguir introdução de fundamento e citação|
|E17|Perdeu o pedido seguido por vírgula|Aceitar inciso após o verbo|

A referência inicial usa [9586eff](https://github.com/mbpaschoal/legal-workflow-automation/commit/9586eff). Ambas as execuções usam PDF.js 6.5.438 e regras locais em TypeScript. A segunda usa [as regras corrigidas](../ui/evidence.ts). Os quatro erros foram usados para ajustar o leitor. O resultado atual mede regressão. Para estimar desempenho em documentos novos, reservar outra amostra com redações e layouts distintos e congelar as regras antes da execução.

## Reprodução

Use Python 3.12 e Node 24. Para recalcular as métricas registradas, execute na raiz do repositório, sem instalar dependências adicionais.

```sh
python3 evaluation/score.py
python3 -m unittest discover -s evaluation -v
```

Para refazer a leitura, instale as dependências da [interface](../README.pt-BR.md) e use Chrome local. Gere a versão estática com a API de exemplos. A instalação temporária do Playwright abaixo é para macOS ou Linux.

```sh
(cd ui && pnpm build)
python -m src.api
TOOLS=$(mktemp -d)
npm install --prefix "$TOOLS" --ignore-scripts playwright@1.62.1
NODE_PATH="$TOOLS/node_modules" node evaluation/run.cjs
python evaluation/score.py
```

A execução substitui observed.json e RESULTS.md. O arquivo baseline.json permanece intacto. A versão do Chrome e os tempos podem variar. Diferenças atuais fazem o avaliador sair com erro. A aplicação não precisa de servidor externo.

Para verificar os PDFs distribuídos, instale pypdf 6.21.4 e execute `python evaluation/verify.py`. Para regenerá-los em uma cópia de trabalho, use reportlab 4.4.10 e `python evaluation/generate.py`. O avaliador exige os mesmos bytes das execuções salvas.

## Segunda leitura opcional em macOS

O experimento [review.swift](review.swift) usa o modelo local do sistema apenas sobre os textos fictícios. Não faz parte do site. Em um Mac compatível com Foundation Models, com o modelo disponível, rode na raiz do projeto.

```sh
swiftc -parse-as-library evaluation/review.swift -o /tmp/lf-reader
python3 evaluation/shadow.py input | /tmp/lf-reader | python3 evaluation/shadow.py
```

No teste em macOS 27.2.1, foram 11 classificações corretas de urgência, uma incorreta e oito abstenções. Usar a divergência ou abstenção como alerta extra geraria nove conferências adicionais nos 20 exemplos que as regras já classificaram corretamente. O modelo não substitui a revisão. A saída pode variar conforme o sistema e a versão local do modelo.

## English summary

Twenty synthetic Portuguese PDFs contain 38 pages and 39 labelled facts. The initial reader matched 16 of 20 cases, missed three of ten urgent requests and raised one false alert. All monetary outputs matched, including five abstentions. After rule changes all 20 cases passed on the same files. This is regression coverage, not independent evidence of generalization. The runner uses an isolated Chrome profile and the actual browser import and JSON export flow. Run the commands above to reproduce the scores or repeat the extraction.
