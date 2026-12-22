# LegalFlow AI · avaliação v1

A primeira coluna mede a versão 9586eff. A segunda reutiliza os mesmos casos após ajustar as regras. Mede regressão e não generalização.

| Indicador | Inicial | Após ajuste |
|---|---:|---:|
| Casos integralmente corretos | 16/20 (80.0%) | 20/20 (100.0%) |
| Prioridade | 16/20 (80.0%) | 20/20 (100.0%) |
| Valor incluindo abstenções | 20/20 (100.0%) | 20/20 (100.0%) |
| Conflito | 20/20 (100.0%) | 20/20 (100.0%) |
| Lista de páginas ilegíveis | 20/20 (100.0%) | 20/20 (100.0%) |
| Contagem de páginas | 20/20 (100.0%) | 20/20 (100.0%) |
| Encaminhados à fila de revisão | 20/20 (100.0%) | 20/20 (100.0%) |
| Valor definido correto | 15/15 (100.0%) | 15/15 (100.0%) |
| Abstenção correta | 5/5 (100.0%) | 5/5 (100.0%) |
| Precisão dos alertas de urgência | 7/8 (87.5%) | 10/10 (100.0%) |
| Sensibilidade a pedidos urgentes | 7/10 (70.0%) | 10/10 (100.0%) |
| Precisão das evidências | 35/39 (89.7%) | 39/39 (100.0%) |
| Cobertura das evidências | 35/39 (89.7%) | 39/39 (100.0%) |
| Trecho e página localizados | 39/39 (100.0%) | 39/39 (100.0%) |
| Evidências sem trecho correspondente na página | 0 | 0 |
| Falsos alertas / urgências perdidas | 1 / 3 | 0 / 0 |

## Casos

P1 indica pedido atual de tutela. P2 indica conferência sem esse alerta. A categoria descreve o cenário sintético e não é uma classificação prevista pelo leitor.

| PDF | Cenário | Gabarito | Inicial | Após ajuste | Divergências iniciais | Divergências atuais |
|---|---|---|---|---|---|---|
| [LF-E01](pdfs/LF-E01.pdf) | Cobrança indevida | P1 | P1 | P1 | OK | OK |
| [LF-E02](pdfs/LF-E02.pdf) | Cobrança indevida | P2 | P2 | P2 | OK | OK |
| [LF-E03](pdfs/LF-E03.pdf) | Cobrança indevida | P2 | P2 | P2 | OK | OK |
| [LF-E04](pdfs/LF-E04.pdf) | Cobrança indevida | P1 | P2 | P1 | priority, evidence | OK |
| [LF-E05](pdfs/LF-E05.pdf) | Fraude | P1 | P1 | P1 | OK | OK |
| [LF-E06](pdfs/LF-E06.pdf) | Fraude | P2 | P2 | P2 | OK | OK |
| [LF-E07](pdfs/LF-E07.pdf) | Fraude | P1 | P1 | P1 | OK | OK |
| [LF-E08](pdfs/LF-E08.pdf) | Fraude | P2 | P1 | P2 | priority, evidence | OK |
| [LF-E09](pdfs/LF-E09.pdf) | Negativação | P1 | P1 | P1 | OK | OK |
| [LF-E10](pdfs/LF-E10.pdf) | Negativação | P2 | P2 | P2 | OK | OK |
| [LF-E11](pdfs/LF-E11.pdf) | Negativação | P1 | P2 | P1 | priority, evidence | OK |
| [LF-E12](pdfs/LF-E12.pdf) | Revisão contratual | P2 | P2 | P2 | OK | OK |
| [LF-E13](pdfs/LF-E13.pdf) | Revisão contratual | P2 | P2 | P2 | OK | OK |
| [LF-E14](pdfs/LF-E14.pdf) | Revisão contratual | P1 | P1 | P1 | OK | OK |
| [LF-E15](pdfs/LF-E15.pdf) | Empréstimo não contratado | P1 | P1 | P1 | OK | OK |
| [LF-E16](pdfs/LF-E16.pdf) | Empréstimo não contratado | P2 | P2 | P2 | OK | OK |
| [LF-E17](pdfs/LF-E17.pdf) | Empréstimo não contratado | P1 | P2 | P1 | priority, evidence | OK |
| [LF-E18](pdfs/LF-E18.pdf) | Ambíguo | P2 | P2 | P2 | OK | OK |
| [LF-E19](pdfs/LF-E19.pdf) | Ambíguo | P2 | P2 | P2 | OK | OK |
| [LF-E20](pdfs/LF-E20.pdf) | Ambíguo | P1 | P1 | P1 | OK | OK |

## Execução

- Inicial · Chrome 159.0.8154.113 · média de 80.1 ms do envio à identificação do PDF na tela, 20 arquivos locais. Reenvio de LF-E01.pdf sem duplicidade.
- Após ajuste · Chrome 159.0.8154.113 · média de 79.8 ms do envio à identificação do PDF na tela, 20 arquivos locais. Reenvio de LF-E01.pdf sem duplicidade.

Tempos incluem a automação. Uma execução por versão, sem inferência sobre ganho de desempenho. [Método e limites](README.md).
