# Plano de avaliação v6.7 · Paired OCR protocol

A unidade é uma página de um PDF sintético. A primeira leitura mantém o algoritmo da v6.5. A segunda reduz tinta saturada na cópia, usa contraste local conforme a nitidez e busca inclinações pequenas por projeção. Nenhum resultado substitui o outro. O alerta usa igualdade de transcrições completas em NFC, incluindo caixa e espaços. Se ambas estiverem vazias, informar ausência de texto. Em falha parcial, preservar a primeira e sinalizar a limitação.

- Desenvolvimento em 12 textos × 6 condições da v6.6. Exigir primeira leitura igual ao arquivo observado, byte por byte em cada texto. Medir ganhos e perdas, sem escolher por gabarito.
- Validação reservada com 12 novos textos × 6 condições. Gabarito e hashes produzidos por QA antes do OCR. Congelar implementação, avaliador e entradas antes da primeira leitura. Manter a primeira execução completa. Não reajustar os filtros nesse lote.
- Reutilizar [a regra exata da v6.6](../ocr66/score.py) para as duas saídas. Contar frases negativas e afirmativas, linhas de data e valor, acerto simultâneo, ganhos, perdas, divergências e erros conjuntos sem divergência. Separar controles e 60 variantes degradadas. Ausências contam como falha. Uma linha exata pode coexistir com conteúdo incorreto no restante da página.
- Manter a decisão bloqueada nos dois fluxos. Checar interrupção, falha parcial, saídas longas, escape, ausência de POST, tela pequena e desktop. Interromper a publicação se o original ou a primeira leitura forem substituídos ou se houver liberação de aprovação.

The frozen comparison measures both readings independently. It counts recoveries and regressions against the first pass, without using the references to select an answer. The reserved set is for a single evaluation of the frozen candidate.
