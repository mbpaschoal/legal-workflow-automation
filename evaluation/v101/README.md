# OCR v10.1 · Conferência de peças digitalizadas

[English](#english) · [Resultados agregados](results.json) · [Método de contagem](score.py) · [Créditos](../../CREDITS.md)

**Errata v10.2** · Um dos oito alvos do controle com texto selecionável tinha uma palavra incorreta no gabarito. A leitura anterior já continha a palavra correta. O registro histórico abaixo foi mantido. [Reavaliação](../v102/README.md) sem ganho atribuído ao OCR.

**Correction** · One selectable-text control reference was wrong. The previous reading already contained the correct word. Historical counts below are unchanged. No OCR gain was credited.

**Como usar.** Abra a página original e clique em **Conferir imagem com OCR** se o texto selecionável estiver incompleto. Em uma digitalização sem texto, entre diretamente em **Conferir com OCR**. Após as duas leituras, use **Reler com suavização** se um trecho parecer incorreto. Confira a página antes de usar o resultado. O filtro pode eliminar acentos e sinais. Os avisos automáticos cobrem as duas primeiras leituras. A terceira não substitui nenhuma delas, nem altera a análise ou a aprovação.

## O que foi medido

Seis PDFs institucionais reais, 14 páginas físicas selecionadas e quatro alvos por página, sem degradação artificial. São duas iniciais sobre matéria bancária (uma cautelar coletiva e uma ação de controle constitucional), duas contestações padrão da Caixa disponibilizadas pela Justiça Federal e duas contestações do Procon em outros setores. Nenhuma conclusão sobre ações individuais de correntistas. As defesas padrão têm finalidade judicial real, mas não equivalem a respostas individualizadas.

| Lote | Alvos | Chromium, duas → até três leituras | WebKit, duas → até três leituras |
|---|---:|---:|---:|
| Ajuste, três peças | 24 | 22 → 23 | 23 → 23 |
| Reserva bancária, duas outras peças | 24 | 20 → 21 | 20 → 21 |
| Controle com texto selecionável | 8 | indisponível → 7 | indisponível → 7 |

Na reserva, o ganho veio da contestação. A inicial constitucional continuou com duas falhas, incluindo uma data carimbada. A reserva tem documentos diferentes, mas uma origem institucional é compartilhada com o ajuste. O controle de acesso não entra no ganho pareado.

**Cobertura** significa que um trecho do gabarito aparece em pelo menos uma transcrição da mesma página. Não há escolha automática da melhor leitura. A primeira e a segunda transcrições permaneceram idênticas às da v10.0 nas 12 páginas comparáveis. Na reserva, a primeira isolada encontrou 20/24 em ambos os navegadores. A segunda encontrou 19/24 e 18/24, respectivamente. A suavizada encontrou 21/24 em ambos. Amostra pequena e intencional, sem estimativa de precisão integral ou de ganho geral.

## Protocolo

Um agente de QA transcreveu visualmente os alvos antes de consultar saídas do OCR. Seleção por arquivo, sem compartilhar páginas do mesmo PDF entre ajuste e reserva. Os gabaritos foram congelados e conferidos por hash. Os testes usaram os PDFs originais no navegador em loopback, com controle de rede e armazenamento. Textos comparados em NFC, sem diferença de caixa ou espaços repetidos, com limites de dígitos e pontuação preservada. As categorias do teste incluem datas, valores, percentuais, negativas e expressões processuais. O relatório contém somente contagens.

Para repetir o método com seus próprios dados, forneça uma lista JSON de referências com file, page, sha256, group (development, holdout ou manual) e targets. Verifique os hashes contra o arquivo antes de pontuar. Cada entrada JSONL contém file, pages (número físico começando em 1), first e second. A candidata inclui smooth. O grupo manual só entra na candidata. Para o teste de interface, use exclusivamente o controle sintético de duas páginas gerado abaixo, com Pillow, ReportLab e Playwright disponíveis.

    python3 score.py references.json baseline.jsonl candidate.jsonl
    python3 -m unittest discover -s .
    python3 ../v100/scanner.py /tmp/control.pdf
    node manual.cjs http://127.0.0.1:5173/ /tmp/control.pdf

## English

Open an original page and choose **Check image with OCR** if its selectable text is unreliable. After the first two readings, **Read with smoothing** provides an optional third transcript. Compare it with the source. Automatic warnings still cover only the first two readings. Neither analysis nor approval changes.

We sampled 14 pages from six original public institutional documents. Two banking-related filings (a collective protective action and a constitutional challenge), two standard bank defenses and two consumer agency defenses in other industries were included. Individual customer litigation remains untested here. The holdout used distinct files, with partial institutional overlap. On its six pages, both browsers went from 20/24 targets present in either original reading to 21/24 with the optional third reading. The extra match came from the defense. Two additional pages with selectable text became accessible for OCR, yielding 7/8 targets separately. Coverage across alternatives does not measure automatic selection, page accuracy or legal correctness. The original two readings were unchanged across all paired pages. Only aggregate results are distributed.
