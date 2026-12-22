# Triagem bancária simulada

## Decisão do analista

Após a citação do banco, a equipe consulta os autos, separa a inicial e eventuais decisões e confere o que pedir ao cliente antes de preparar a defesa. [Compare as quatro peças fictícias na v9](../evaluation/v9/README.md). Uma referência a outra decisão pode parecer urgente. Dois valores incompatíveis podem levar ao cadastro de uma quantia incorreta.

## Primeira etapa com exemplos rotulados

1. A entrada JSON fornece ID e trechos previamente rotulados por página.
2. A função classify distingue pedidos, precedentes, decisões e valores. Repetições da mesma quantia contam como um único valor.
3. A função ingest preserva as evidências em JSON junto à decisão derivada em SQLite. A chave primária impede duplicidade por ID. Uma falha desfaz o lote.
4. A consulta devolve uma linha por caso pendente. O analista ainda precisa conferir o documento e decidir como tratar a divergência.

A persistência em um arquivo facilita a reprodução local. O modelo atual privilegia consulta por caso. Buscar cada trecho separadamente pode justificar uma tabela de evidências. A integração local está descrita no [guia de uso](../README.pt-BR.md#como-funciona-na-prática).

## Critério de sucesso

Nos três exemplos, o pedido atual vem primeiro, o precedente isolado com valor conhecido sai da fila e os dois valores incompatíveis permanecem auditáveis. O teste mede o comportamento da regra. Qualidade de extração, tempo poupado e economia financeira seguem sem medição.

## Primeira experiência navegável

```mermaid
flowchart LR
  A[Exemplos rotulados] --> B[Regras Python e SQLite]
  B --> C[FastAPI local]
  B --> D[JSON do GitHub Pages]
  C --> E[React e TypeScript]
  D --> E
  E --> F[Revisão na sessão]
  F --> G[Exportação JSON]
```

A API local valida cada lote em memória. O endpoint POST permite testar entradas sintéticas pela documentação interativa. O programa de terminal mantém o banco em disco. No site, cada visitante altera apenas sua própria sessão. O JSON exportado guarda o valor original, as evidências e a decisão. A versão local já permite guardar decisões. Autenticação, encaminhamento externo e auditoria para uso profissional continuam pendentes.

Na validação inicial, a fila tinha dois casos pendentes entre três exemplos, um deles prioritário. Onze testes automatizados passaram. O fluxo de navegação foi verificado em Chrome de 320 a 1440 pixels de largura. A aplicação usa regras sobre rótulos fornecidos. Esses testes não estimam acurácia de leitura de documentos.

## PDF no navegador

PDF.js → texto separado por página → regras de identificação → trechos com página e tipo → conferência no PDF → exportação JSON. A amostra tem três páginas e quatro evidências esperadas. A execução no Chrome local e público encontrou as quatro. Essa conferência é um teste de regressão de uma amostra controlada. Os testes posteriores com documentos fictícios estão nos [resultados da avaliação](../evaluation/RESULTS.md).

O navegador lê o PDF, inclusive no GitHub Pages. Na integração local, o usuário pode enviar os resultados da leitura pelo fluxo local para gravá-los no banco. O arquivo permanece em memória para abrir a fonte e sai da sessão ao reiniciar. Uma assinatura de conteúdo SHA-256 identifica reenvios idênticos. O sistema preserva cada ocorrência com a numeração física do PDF. Ele prioriza pedidos explícitos e mantém todos os PDFs na fila para conferência.

## Entrada automática local

Com a [pasta de entrada](../automation/README.md#automatic-inbox) configurada, o Node-RED solicita verificações a cada 15 segundos. O leitor em Node usa as mesmas regras de página e extração do navegador. Os resultados passam pela validação e entram na fila local como pendentes. A revisão humana e o reenvio das decisões continuam manuais.

## Migração do motor de automação

A primeira integração local usou n8n. Beatriz escolheu Node-RED para manter um fluxo visual com licença livre (Apache-2.0). O Codex implementou os fluxos de migração. O produto serve de exercício prático reproduzível nos dois motores com a mesma API e os mesmos exemplos sintéticos. A integração retém os contratos HTTP do webhook e da varredura. O leitor e a API cuidam da extração, dos lotes, da deduplicação e das decisões no SQLite.

O cenário de conferência usa o mesmo identificador no reenvio de um caso após a perda simulada da confirmação. Na pasta, 11 PDFs distintos ocupam pelo menos dois lotes. A reversão para o n8n preexistente usa a mesma pasta e o mesmo banco, com um único agendador ativo. [Mapeamento de nós, execução e reversão](../automation/README.md#engine-migration--migração-do-motor).
