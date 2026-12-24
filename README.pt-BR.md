# LegalFlow AI

[English](README.md)

## v16.3 · Qual pedido a defesa precisa conferir primeiro?

[Abrir a simulação em português](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot) · [Vídeos e roteiro](docs/walkthrough-v16.md) · [Estudo de caso](docs/case-v16.md)

[Mapa de pedidos sem título](evaluation/v16.3/README.md) · A regra acrescenta trechos para conferência humana. A fila continua com a mesma prioridade. [v16.2](https://mbpaschoal.github.io/legal-workflow-automation/v16.2/)

Você prepara a contestação de um banco. O cliente pede a suspensão imediata de uma cobrança. Depois de uma falha no envio, os três registros aparecem na fila, mas o pedido perdeu a marca de urgência. O que a contagem deixou passar?

1. Como **Analista**, envie o lote com as opções iniciais. Confira qual registro falta e reenvie o lote. Cada documento deve aparecer uma vez.
2. Mude para **Advogado**. Na página 2 de U-01, a parte pede a suspensão. Na página 3 de P-02, a liminar foi concedida em outro processo. Confira a fonte e corrija a prioridade de U-01. O pedido, por si só, não comprova que o juiz o deferiu.
3. Troque 300 por 150 casos por mês. Com as demais premissas do banco, o saldo anual estimado cai de R$ 560 para −R$ 2.140. Veja por que a expansão fica bloqueada. Como advogado, decida como seguir e exporte o resumo.

A escolha de começar pela defesa vem de uma tarefa do contencioso bancário. Antes de responder à inicial, o advogado precisa separar o que a parte pede do que o juiz já decidiu. [Veja como adaptar o fluxo a outras áreas](#por-que-o-direito).

**No navegador**, os trechos e os custos são fictícios. O piloto não lê sua pasta, autentica pessoas nem consulta tribunais. **Na instalação local**, o Node-RED pode monitorar uma pasta configurada. O exercício de integração em Python e SQLite roda separadamente. Use apenas exemplos fictícios.

[Instalação e arquitetura](pilot/README.md) · [Como verificar os resultados](evaluation/v16/README.md) · [Privacidade](docs/data-privacy.md) · [Créditos](CREDITS.md) · [Alterações](CHANGELOG.md)

![Tela do piloto antes do envio de três registros fictícios](docs/pilot-1280.png)
[Ver a tela em 390 px](docs/pilot-390.png) · [v16.1](https://mbpaschoal.github.io/legal-workflow-automation/v16.1/#pilot) · [Piloto original v16](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot) · [Índice histórico](https://mbpaschoal.github.io/legal-workflow-automation/portfolio/)

## Versões anteriores

[Nova série · Operação e acessibilidade](docs/operations.md) · [Verificações](evaluation/v11/README.md)

**[Experimentar o LegalFlow AI v10.5](https://mbpaschoal.github.io/legal-workflow-automation/)** · Inteligência documental para o contencioso cível. Clique em **Analisar a inicial** e selecione a defesa do réu. Confira as alegações, os pedidos de indenização e a página original antes de preparar a contestação.

[Vídeo de 44 segundos](docs/v10.5-pt.webm) · [Descrição em texto](docs/walkthrough-v10.5.md) · [Vídeo em inglês](docs/v10.5-en.webm)

[Conferência de códigos](evaluation/v105/README.md) · Nos 24 códigos sintéticos reservados, uma opção exata apareceu em 24 casos nos dois navegadores. O WebKit passou de 23 para 24 e o Chromium manteve 24. A primeira leitura acertou 18 e 20, respectivamente. Confira na imagem, sobretudo se houver letras entre números.

[Auditoria de exatidão numérica](evaluation/v104/README.md) · Campos sintéticos. Primeira leitura 30/36, pelo menos uma alternativa exata 35/36. Validação em iniciais bancárias individuais reais pendente.

[Conferir datas e trechos cortados](evaluation/v103/README.md) · Em quatro páginas digitalizadas inéditas, a cobertura assistida do recorte passou de 15/16 para 16/16 alvos. Confira cada leitura na imagem.

[Conferir carimbos e trechos por recorte](evaluation/v102/README.md) · Em quatro páginas inéditas, o recorte opcional recuperou uma data e elevou a cobertura de 4/8 para 5/8. Confira o mês na imagem.

[Iniciais e contestações](evaluation/v101/README.md) · Com a leitura suavizada opcional, a cobertura na reserva passou de 20 para 21 de 24 alvos nos dois navegadores. Confira a página original.

v10.0 · [Auditoria de digitalizações reais](evaluation/v100/README.md) · Sete páginas com marca de scanner passaram a oferecer OCR. A última reserva independente manteve 36/45 alvos no Chromium e 35/45 no WebKit.

v9.9 · [Auditoria do OCR](evaluation/v99/README.md) · Regressão de frases do WebKit corrigida. Em 48 novos PDFs sintéticos os acertos monetários se mantiveram em 29/36 no Chromium e 31/36 no WebKit. Ambos acertaram 44/48 datas. Confira a imagem original.

v9.8 · [OCR e conferência da fonte](evaluation/v98/README.md) · Auditoria sintética inédita, 24/28 valores no Chromium e 25/28 no WebKit. Ambos repetiram uma quantia errada. Confira o original.

v9.7 · [Recuperação de valores e datas](evaluation/v97/README.md) · Em 36 PDFs sintéticos inéditos, 27/28 valores e 35/36 datas no Chromium e no WebKit. Confira as leituras na página.

v9.6 · [Separadores danificados](evaluation/v96/README.md) · Segunda leitura em 36 PDFs sintéticos inéditos, 14 → 25/28 quantias por navegador. Datas e valores sob sombra ficaram estáveis. Confira a página.

v9.5 · [Sombras e escala](evaluation/v95/README.md) · Falha do WebKit corrigida no caso conhecido. Ambos mantiveram 18/20 nas sombras sintéticas inéditas. Confira as quantias na página.

v9.4 · [Valores monetários no OCR](evaluation/v94/README.md) · Segunda leitura em 40 quantias sintéticas inéditas, 40/40 no Chromium e 39/40 no WebKit. Conferência humana obrigatória.

[Digitalizações com numeração selecionável](evaluation/v93/README.md) · 14 iniciais sintéticas, 56 PDFs. A revisão por OCR preserva as decisões da fila.

[Iniciais bancárias individuais](evaluation/v92/README.md) · 4/4 fluxos na reserva e 1/2 no lote adicional antes das correções. Textos editoriais sem autenticação nos autos.

[Avaliação com peças reais](evaluation/v91/README.md) · 31/32 fluxos corretos no reteste após ajustes, incluindo 5/5 iniciais bancárias. Primeira passagem nos lotes reservados e adicionais de 7/9 e 3/7, respectivamente.

[Três fluxos e quatro PDFs do mesmo processo](evaluation/v9/README.md) · [Dez exemplos sintéticos](docs/first-use.md) · [Testes do leitor v8.2](evaluation/v82/README.md) · [English](README.md)

## Por que o Direito?

Escolhi o Direito pela minha formação e experiência profissional. Conhecer a rotina jurídica me ajuda a identificar onde uma leitura apressada pode confundir um pedido com uma ordem judicial e onde a decisão depende de uma pessoa.

O projeto demonstra como transformar documentos em informações verificáveis. Leitura de PDFs, OCR, evidências por página, controle de duplicidades e revisão humana podem ser reaproveitados em outras áreas. Em operações financeiras, por exemplo, seria possível conferir valores e vencimentos de chamadas de capital. Isso exigiria adaptar campos, regras e prioridades e validar outra amostra de documentos. A versão atual foi desenvolvida para o contencioso cível brasileiro.

[Abrir a demonstração local com Docker Compose](docs/docker.md)

[Comparação de leituras](evaluation/ocr67/README.md) · Baixe o [PDF fictício inclinado](evaluation/ocr67/inclinada.pdf), importe no aplicativo e selecione **Conferir com OCR → Ler imagem com OCR**. Mesmo quando as leituras coincidem, confira o original.

[Teste de OCR v6.6](evaluation/ocr66/README.md) · 21 das 60 páginas sintéticas degradadas preservaram as três linhas críticas. Confira datas, valores e negativas no original.

**v6.3** · [Testar com 244 páginas fictícias](ui/public/blocos-demo.pdf) · [Leitura integral, evidências e limites](evaluation/defenses/V63.md). Abra o arquivo em **Abrir PDF**.

[Abrir demonstração](https://mbpaschoal.github.io/legal-workflow-automation/) · [English](README.md) · [Vídeo v10.5](docs/v10.5-pt.webm) · [Celular](docs/mobile.png) · [Estudo de caso](docs/discovery.md) · [Créditos e licenças](CREDITS.md) · [Segurança](SECURITY.md)

**Leitor v6.2** identifica quem pede a medida e separa relatos de pedidos próprios da defesa. [Experimente a contestação fictícia](ui/public/contestacao-demo.pdf) · [Resultados e limites](evaluation/defenses/V62.md). Confira toda contestação manualmente.

## Como funciona na prática

Após a citação de um banco, a equipe autorizada consulta os autos e separa a inicial, os anexos e eventuais decisões. O LegalFlow ajuda a localizar o que conferir e quais subsídios solicitar ao cliente. Pela parte autora, a equipe pode analisar a contestação para avaliar uma réplica. Pela parte apelada, pode confrontar a apelação com a sentença para preparar contrarrazões. A equipe verifica as comunicações e os prazos nos canais oficiais.

**Se eu colocar dez PDFs na pasta da empresa, eles entram na fila?** Sim, se for a [pasta de entrada configurada](automation/README.md#automatic-inbox) na versão local. Use apenas PDFs fictícios. Com o monitoramento da pasta ativo, o Node-RED pede uma verificação a cada 15 segundos. O LegalFlow lê até dez PDFs por vez, registra os casos e destaca os pedidos urgentes. O navegador pode ficar fechado. Os originais permanecem na pasta.

**Exemplo de uso no escritório.** Uma assistente copia 25 PDFs para a pasta de entrada. O sistema distribui a leitura em pelo menos três lotes. Um arquivo corrompido aparece no aviso de falhas e os demais continuam. Uma cópia idêntica, mesmo com outro nome, não cria outro caso. Abra **Fila → Banco local → Atualizar** para conferir os registros. Use **Reabrir original** para revisar o documento e **Enviar ao fluxo local** para salvar a decisão. A revisão continua com a equipe.

### Como testar manualmente no navegador

1. **Você escolhe o documento.** Na [demonstração pública](https://mbpaschoal.github.io/legal-workflow-automation/), abra **Visão geral** e clique em **Testar PDF de exemplo**. Use somente documentos fictícios.
2. **O LegalFlow destaca o que conferir.** No exemplo, a página 1 cita uma decisão de outro processo. É na página 2 que a parte pede uma medida urgente. O sistema dá prioridade à conferência desse pedido. Cabe à equipe verificar se ele foi concedido.
3. **Você resolve as dúvidas.** A página 1 indica R$ 8.000 e a página 3 indica R$ 9.000. O sistema mostra os dois trechos e deixa o valor em aberto. Você pode conferir o original, corrigir e aprovar o registro ou marcá-lo para análise. Essa marcação não envia mensagem a um advogado.
4. **Na versão local, você escolhe quando registrar o caso.** Clique em **Enviar ao fluxo local** antes ou depois da revisão. O fluxo local repassa os trechos, páginas, alertas e decisões ao serviço que grava o caso e devolve a confirmação. O arquivo e seu nome ficam no navegador. Em **Fila → Banco local**, você consulta os casos recebidos. Se mudar uma decisão depois, envie novamente para atualizar o mesmo registro.

A demonstração pública permite testar a leitura e a revisão no navegador. A fila persistente exige a [instalação local](automation/README.md). O leitor usa regras para reconhecer expressões em português e pode deixar passar um pedido. Páginas que contêm apenas imagens precisam de leitura humana.

**Leitor v6.1** · O pedido atual da parte pode aparecer no mesmo recurso que uma negativa anterior. A atualização separa o pedido do histórico e de ementas citadas, preservando as páginas para conferência. [Resultados em 13 documentos públicos e limites da avaliação](evaluation/HOLDOUT.md). Reabrir um PDF inicia uma revisão própria da nova versão. As decisões anteriores continuam disponíveis no histórico.

**Confira sempre o original.** A v6 acertou os dois campos em 64 de 65 [peças públicas conhecidas](evaluation/HOLDOUT.md) e recuperou os dois pedidos urgentes perdidos pela v5. Essa medição é de regressão. Consulte também as limitações no [teste de estresse sintético](evaluation/stress/README.md).

![Área de triagem](docs/desktop.png)

## Conferir a origem de um dado

Em **Visão geral**, clique em **Testar PDF de exemplo** ou abra um PDF sintético com texto em português (até 10 MiB e 250 páginas). Filtre as evidências por página. Use o botão de cada trecho para conferir o original. Na amostra, a página 1 cita um precedente e informa R$ 8.000. A página 2 contém o pedido atual. A página 3 informa R$ 9.000. O valor fica indeterminado e a prioridade é preservada.

![Revisão por página](docs/pdf-review.png)

PDF.js lê o documento no navegador. A exportação inclui nome, SHA-256, páginas, trechos, valores e decisão. Reabrir os mesmos bytes seleciona o caso existente na sessão. A extração usa padrões em português e pode errar com outras redações ou colunas. Páginas sem texto exigem revisão manual. O OCR opcional em português auxilia a conferência. O monitor de pasta continua sem OCR.

## Experimentar uma divergência

Abra **Fila** e selecione LF-003. Duas páginas apresentam valores diferentes. A aprovação exige um valor. Use 9000 para simular uma correção ou encaminhe para conferência. Exporte o JSON e compare a evidência original com a decisão. O encaminhamento é simulado.

O site público carrega o resultado de regras Python aplicadas previamente a três exemplos rotulados. As decisões ficam no navegador. A leitura de PDFs funciona separadamente no navegador.

### Conferência dos PDFs

O leitor diferencia a declaração do valor da causa de referências percentuais usadas no cálculo de honorários. Se a quantia em algarismos não corresponder à forma por extenso entre parênteses, o campo fica indeterminado e exige conferência. A comparação cobre formas usuais em português e pode não reconhecer outras grafias, texto dividido entre páginas ou valores sem o símbolo R$.

![Alerta de conferência em um PDF fictício](docs/amount-check.png)

O leitor procura pedidos no título e no corpo, incluindo verbos no plural e pedidos liminares. Ele reúne linhas da mesma página para buscar o valor após referências legais. **Confiança limitada** indica valor não resolvido ou ausência de pedido detectado. É um aviso qualitativo. Para aprovar nessas condições ou ao editar um valor, confira o documento e marque a confirmação. Se houver páginas ilegíveis, encaminhe para revisão. As decisões de PDFs da versão anterior continuam no histórico e exigem nova revisão no leitor atualizado.

## Recuperar e apagar decisões

Aprove uma correção, desfaça e encaminhe. Recarregue e abra **Histórico**. Cada ação mantém a data e o valor original. Desfazer reabre a revisão e mantém os eventos anteriores. **Excluir histórico** remove as decisões de um caso. **Reiniciar** apaga todo o histórico local do aplicativo e fecha os PDFs após confirmação.

![Histórico de decisões](docs/history.png)

O navegador guarda identificadores, ações, horários e valores em centavos no localStorage. Para PDFs, usa o SHA-256 do conteúdo. O histórico não guarda o arquivo, o nome ou os trechos. Abra os mesmos bytes em **Fila** para recuperar a análise com a decisão. Cada caso no JSON mantém a extração inicial, a decisão vigente em `review` e os eventos em `history`. Para incluir um PDF no JSON, abra-o nesta sessão.

Use apenas dados fictícios. Quem acessa o mesmo perfil ou executa código na mesma origem pode ler ou alterar esse registro. Ele não é uma trilha de auditoria inviolável. O navegador pode bloquear ou limpar o armazenamento. Evite edições simultâneas em várias abas. A exclusão não afeta exportações já baixadas.

## Avaliação da extração

[Base e método](evaluation/README.md) · [Resultados por PDF](evaluation/RESULTS.md) · [Gabarito](evaluation/gold.json)

Na primeira execução, 16/20 casos sintéticos ficaram integralmente corretos. O leitor localizou os 39 trechos na página certa, mas classificou quatro incorretamente. Perdeu três pedidos urgentes e gerou um falso alerta. Após as correções os mesmos 20 casos passaram como regressão. O desempenho em petições reais permanece desconhecido.

## Executar a API e a interface localmente

Use Python 3.12, Node 24 e pnpm 11 a partir da raiz do repositório no macOS ou Linux.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node --test ui/*.test.mjs
cd ui
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
cd ..
python -m uvicorn src.api:app --host 127.0.0.1 --port 8726
```

Abra [a versão local](http://127.0.0.1:8726/) ou [a documentação da API](http://127.0.0.1:8726/docs). GET /api/cases.json executa as regras a cada consulta. POST /api/triage aceita uma lista no [formato dos exemplos](examples/cases.json). Cada requisição usa seu próprio banco SQLite em memória. Para gravar os casos em disco, use `python src/legalflow.py`.

Após compilar a interface, execute `python -m src.api` para gerar os dados estáticos em ui/dist. A branch gh-pages serve o conteúdo desse diretório. Veja a [arquitetura](docs/discovery.md).

## Regras

Cada ID inteiro positivo identifica uma submissão. As evidências exigem página positiva, trecho e tipo (request, precedent, decision ou amount). Valores usam centavos inteiros não negativos. Pedido expresso tem prioridade 1. Valor ausente ou conflitante fica nulo e exige revisão com prioridade 2, salvo pedido urgente. O menor ID desempata.

Reenviar o mesmo ID com evidências diferentes, inclusive em outra ordem, rejeita o lote. O programa confia nos rótulos e valores fornecidos. Conferir a fonte original e detectar o mesmo documento com IDs diferentes exigem etapas adicionais.

## Automação local

[Execute o fluxo do Node-RED](automation/README.md) com um caso sintético em JSON. A FastAPI valida as evidências e grava o resultado em SQLite. O teste de integração simula a perda da confirmação após a gravação e verifica que o reenvio não cria duplicatas. O serviço local é independente da demonstração pública.

Com a [integração local do leitor](automation/README.md#pdf-reader--leitor-de-pdfs) habilitada, **Enviar ao fluxo local** grava as páginas de referência, trechos, alertas e histórico de decisões do PDF selecionado. O arquivo e seu nome ficam no navegador. Esse botão envia uma revisão manualmente. A pasta de entrada funciona separadamente.

**Fila → Banco local** reúne PDFs recebidos pelo fluxo local com filtros de pendentes, urgentes, encaminhados e aprovados. Consulte as evidências salvas ou reabra o PDF original para retomar uma revisão. [Configuração e uso](automation/README.md#stored-pdfs--fila-persistente).

**Por que migrei do n8n para o Node-RED**

No n8n, o *Webhook* recebe o envio manual e o *Schedule Trigger* pede a leitura da pasta a cada 15 segundos. Escolhi o Node-RED porque consigo manter essas duas automações visuais com *HTTP In* e *Inject* sob a licença Apache-2.0. A [licença do n8n](CREDITS.md) restringe alguns usos. Mantive a validação e o histórico na FastAPI e no SQLite. Assim, se a confirmação se perder, posso reenviar o mesmo caso e conferir o recibo sem duplicar o registro.

Minha decisão de arquitetura pode ser verificada nos [dois fluxos e no procedimento de reversão](automation/README.md#engine-migration--migração-do-motor). O Codex implementou a migração e executou os [testes de troca de motor](automation/check_switch.py).

Busque PDFs confirmados pelo início do ID ou por um trecho da evidência. A fila mostra 25 registros por página por padrão. [Medições com 10 mil casos sintéticos](docs/queue-performance.md).
