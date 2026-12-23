# OCR · v9.8

Desenvolvimento com a reserva v9.7 e demais regressões. Corrigir a data 15, a negação 20 e a quantia 23. Testar leitura literal da oração e a presença de não separadamente. Risco de apagar traços estreitos, alterar dígitos ou inventar uma negação. Preservar páginas claras, primeira leitura, prazo e limite de uma tentativa adicional. Não promover perda de campo previamente correto nem novos falsos positivos.

Comparar com 3a7e3ab em pares no Chromium e WebKit. Medir separadamente tempo em execução sequencial com os mesmos exemplos. Após congelar a versão, usar 36 páginas inéditas de QA. Nenhum ajuste pelo gabarito final. Registrar limites e revisão humana.

Foi rejeitado um candidato que, sem vestígio numérico, adicionou um dígito em qa/15 (v9.6). A versão seguinte exige traço numérico com separador. A comparação de tempo usa a mesma máquina em série, sem execuções de regressão concomitantes. Relatar separadamente a primeira ativação e a repetição após o carregamento. Quatro casos por motor não sustentam generalização de latência.

Objetos Git de alternate.ts, PdfTools.tsx e style.css congelados antes de avaliar a nova reserva
0cb7f1f17eaaf8f43660df066f04992f3bcd3627
e3bbb438a8585e1c4e9fd7f5aa6305eb0a521044
b37d71abfe5601e09b0e26c77998d2b102b14d86

## Nova reserva após diagnóstico

O primeiro lote inédito expôs uma falha importante em pontos danificados com leve rotação. Em ambos os navegadores o candidato inicial e a v9.7 acertaram 19/28 quantias, 35/36 datas e nenhum controle teve quantia válida. O lote passa a ser regressão. Guardar a comparação inicial e limitar o ajuste de pontos à tentativa adicional já existente. O gabarito seguinte usa conteúdo novo e perfis variados de sombra e inclinação. Separar a medição de tempo da bateria de regressão.

Candidato intermediário de alternate.ts

0685cb0af855f83acaec0aa74f0177eda5ff18ae

A limpeza mais permissiva perdeu a quantia qa/06 da v9.6 em página nítida. Restringir essa mudança às imagens com menos de 20% de transições fortes entre as bordas contadas na horizontal. Exigir nova comparação de todas as páginas. Objeto Git final de alternate.ts antes da avaliação da segunda reserva

e999650749a6368e51b127664271bf6238d5c4c8

## Auditoria

O segundo lote revelou duas perdas isoladas, apesar do ganho líquido. Conservar o caminho de recuperação anterior nos grupos ambíguos e reservar uma leitura de contraste forte a falhas com evidência numérica. O segundo lote passa a integrar os testes de regressão. A terceira amostra de QA fica isolada até a seleção final. Anotar separadamente eventuais perdas nessa auditoria. As medições anteriores ficam preservadas. A ordem visual e a de foco foram alinhadas no celular.

Antigo e novo usam a mesma página física. A variante final testa marcas borradas na segunda leitura, preservando o filtro convencional na tentativa de recuperação. O marcador RS ou R5 acompanhado de data mantém o ganho inicial anterior. O botão de retorno móvel segue as transcrições na ordem do DOM. Objetos Git de alternate.ts, PdfTools.tsx e style.css antes da auditoria
d31b399fa36332764863efb840f4f039aea43c64
7f2753daf74c952bf6b2ae23a42e41cdbff3784a
b686e7db33eeb3994e8c2085faae0c5f64115ce8

Antes de abrir o resultado da auditoria, uma perda de negação no caso 20 da segunda reserva levou a mais uma guarda. Quando ambas as leituras divergem na presença de uma negação e a segunda contém data e quantia, a tentativa já limitada a uma execução pode recuperar a linha negativa original inteira. Preservar os dois campos, sem interpolar texto. Descartar observações preliminares da auditoria e repetir com os objetos finais.
d31b399fa36332764863efb840f4f039aea43c64
b28bfa6aa17529363068c9c14f845a226874eea6
7f2753daf74c952bf6b2ae23a42e41cdbff3784a
b686e7db33eeb3994e8c2085faae0c5f64115ce8

Após o congelamento do OCR, apenas a mensagem de revisão mudou em PdfTools.tsx (objeto 70467cf4229227833fd619c0346112501a11f74d). A redação agora menciona dígitos incorretos coincidentes e o risco de o filtro apagar texto. O worker permaneceu idêntico.

A comparação usa 348 páginas por navegador. O segundo e terceiro lotes foram executados novamente com a guarda final de negação. Nos demais lotes sem essa guarda, uma verificação por página confirmou que nenhuma saída tinha exatamente uma negação na primeira leitura e zero na segunda, condição necessária para ativar o novo ramo. Esses resultados foram reaproveitados. A métrica de oração detecta outras perdas de texto além das três métricas principais.
