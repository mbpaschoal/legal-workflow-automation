# OCR local em atos públicos · v10.0

Comparar 26f1430 e candidato nos mesmos PDFs originais em Chromium e WebKit, na página física 1. Preservar a primeira transcrição, separar indisponibilidade de erro de leitura, registrar ganhos e perdas individuais. Os arquivos, gabaritos, transcrições e nomes ficam fora do repositório. O texto da marca isolada do scanner não pode dispensar revisão humana. Nunca aceitar a nova leitura de título com mudança em valores ou datas válidas ou nas linhas negativas anteriores.

Desenvolvimento com dez páginas de dois municípios e cinco da terceira fonte com marca isolada. Duas reservas independentes do ajuste, uma de nove páginas de quatro municípios distintos dos três anteriores e outra de três leis de outro ano de um município de desenvolvimento. O QA transcreveu os alvos nas imagens antes de consultar as leituras. Cada PDF conta uma vez por navegador. Não editar o gabarito após observar as saídas. Comparar sem distinção de caixa, com espaços normalizados, limites de dígitos e espaço opcional após R$. Não inferir pontuação. Uma ocorrência na página é suficiente. Não estimar precisão de transcrição integral.

Objetos do candidato antes de abrir o resultado das reservas, em ordem de scanPages.ts, pdf.ts, ocrChecks.ts e ocr.worker.ts

a0c29968aefd38f453dc0b2fbf050810fa5bb8f1
f9120690834f48436de3cfce8886679e52c8b471
de422ef32872320a09d9ff4158cdd1f41040fba0
ed893130851355372525da35e9650eb37eaaf3d4

Antes de abrir os resultados, o QA identificou contraprovas de data por extenso, percentual e sinal externo. Adicionadas guardas e preservação de outro cabeçalho válido. Repetir a bateria com estes objetos.

a0c29968aefd38f453dc0b2fbf050810fa5bb8f1
f9120690834f48436de3cfce8886679e52c8b471
62c5024ba209bd63c01bb03580b7e59716c97e0f
ed893130851355372525da35e9650eb37eaaf3d4

A reserva de fonte revelou uma página em branco mesmo antes do OCR. Mantivemos os três alvos no denominador. A correção de renderização adicionou o decoder JBIG2 da distribuição travada. A partir dessa inspeção, a página passou a ser regressão. As duas quantias repetidas incorretamente em Juína também passaram a ser regressões do aviso visual. O aviso não participa da seleção nem da pontuação da leitura.

Reserva posterior do OCR com 12 novas primeiras páginas de outros anos em três municípios já vistos. QA visual independente, 45 campos definidos antes da leitura, sem ajuste do reconhecedor nessa etapa. Os alertas foram refinados à parte enquanto a comparação estava em execução. Dois outros PDFs JBIG2 com camada textual foram usados só para validar renderização. Os três lotes de referência permaneceram inalterados, verificados por SHA-256.

Para reproduzir a contagem com dados próprios, use uma lista JSON com file, sha256, group e fields (m, d, i, p). Gere dois JSONL em ordem, um por versão e navegador, com file, pages (página física 1), first, second e state. Use same ou different para leituras completas. Apenas a linha de base admite notOffered (sem botão) ou missing (página em branco confirmada), ambos com textos vazios. Valide hashes contra os bytes antes de montar a lista. O comparador verifica unicidade e alinhamento. Falta de acesso no candidato ou primeira leitura previamente disponível alterada interrompe a comparação.

    python3 paired_real.py reference.json before.jsonl after.jsonl
    python3 -m unittest discover -s .
    python3 scanner.py /tmp/control.pdf
    node scanner.cjs http://127.0.0.1:5173/ /tmp/control.pdf

O controle sintético requer Pillow, ReportLab e Playwright com Chromium e WebKit no ambiente de teste. Abra a interface compilada com a API de demonstração disponível. Não use PDFs reais no teste público.

A revisão independente encontrou contraprovas adicionais. A versão final compara também datas pontuadas e ISO, sinais separados do percentual e linhas com palavras como “sem”, “nem” e “nunca”. É uma verificação por padrões de escrita. Não cobre todas as formas de uma data, valor ou negativa em português. Use Python 3.12 como no projeto.
