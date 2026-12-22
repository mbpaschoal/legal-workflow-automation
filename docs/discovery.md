# Triagem bancária simulada

## Decisão do analista

Na operação hipotética, uma pessoa lê cada petição, identifica pedidos e valores e define a fila. Uma referência a outra decisão pode parecer urgente. Dois valores incompatíveis podem levar ao cadastro de uma quantia incorreta.

## Fluxo do protótipo

1. A entrada JSON fornece ID e trechos previamente rotulados por página.
2. A função classify distingue pedidos, precedentes, decisões e valores. Repetições da mesma quantia contam como um único valor.
3. A função ingest preserva as evidências em JSON junto à decisão derivada em SQLite. A chave primária impede duplicidade por ID. Uma falha desfaz o lote.
4. A consulta devolve uma linha por caso pendente. O analista ainda precisa conferir o documento e decidir como tratar a divergência.

A persistência em um arquivo facilita a reprodução local. O modelo atual privilegia consulta por caso. Buscar cada trecho separadamente pode justificar uma tabela de evidências. Antes de integrar n8n, expor o contrato por API e testar respostas para entrada inválida e reenvios.

## Critério de sucesso

Nos três exemplos, o pedido atual vem primeiro, o precedente isolado com valor conhecido sai da fila e os dois valores incompatíveis permanecem auditáveis. O teste mede o comportamento da regra. Qualidade de extração, tempo poupado e economia financeira seguem sem medição.
