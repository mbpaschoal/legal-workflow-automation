"""Generate three original synthetic case files and controls for LegalFlow v12."""

import argparse
from hashlib import sha256
from pathlib import Path
from random import Random
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


DOSSIERS = {
    "development/estufa": (
        "LF12-ESTUFA",
        (
            ("PETIÇÃO INICIAL | 22/12/2026", (
                "Autora: Cooperativa Módulo Verde. Ré: Calibrações Prisma de Papel.",
                "Um desvio térmico interrompeu uma sequência de cultivo. Um controlador "
                "reserva ficou disponível, mas a régua de calibração não foi entregue.",
                "Pedidos de mérito",
                "1. Substituir a unidade de controle térmico instalada.",
                "2. Entregar o histórico de calibração desde a última manutenção.",
                "3. Reembolsar o aluguel de sensores provisórios, no valor de R$ 14.460,00.",
            )),
            ("TUTELAS REQUERIDAS NA INICIAL", (
                "Tutela 1. Preservar o controlador removido até as 15h de 24/12/2026, "
                "antes da desmontagem programada do equipamento.",
                "Tutela 2. Entregar espelho dos registros técnicos até as 9h de 25/12/2026, "
                "antes de expirar a retenção.",
                "Somente se faltar acesso ao portal, a autora aceita o espelho em mídia lacrada "
                "como modo alternativo de cumprir a tutela 2. O acesso ainda precisa ser verificado.",
                "Todos os horários são do cenário e estão no fuso de Brasília.",
            )),
            ("PRECEDENTE FICTÍCIO | REF-ESTUFA-FICT-07", (
                "Referência citada pela autora sobre conservação de prova mecânica.",
                "Naquele outro processo, houve remoção em 2 horas e reembolso de R$ 51.310,00.",
                "O trecho descreve exclusivamente a solução do processo citado.",
            )),
            ("RESPOSTA ADMINISTRATIVA DA RÉ | 21/12/2026", (
                "Negamos a entrega do histórico técnico por meio do canal de atendimento.",
                "Orçamento registrado para locação provisória: R$ 12.080,00.",
                "O expediente não contém comprovante de desembolso.",
            )),
            ("RETIFICAÇÃO | 23/12/2026, 8h15", (
                "Após a juntada da inicial, a autora retifica somente o valor do pedido de "
                "reembolso por aluguel de sensores. Onde consta R$ 14.460,00, leia-se R$ 11.460,00.",
                "Houve lançamento repetido de parte da locação na planilha inicial.",
                "Permanecem os demais pedidos e as duas tutelas. Assina a representante da autora.",
            )),
        ),
    ),
    "reserve/abrigo": (
        "LF12-ABRIGO",
        (
            ("PETIÇÃO INICIAL | 22/12/2026", (
                "Autora: Associação Abrigo Pedra Nítida. Ré: Operadora Vala de Giz.",
                "A água retornou por uma ligação de drenagem em uma ala desocupada. "
                "O sensor de nível mantém registro local com descarte programado.",
                "Pedidos de mérito",
                "1. Reparar de modo permanente a ligação de drenagem.",
                "2. Entregar o laudo integral da vistoria de drenagem.",
                "3. Restituir despesas de bombeamento provisório no valor de R$ 27.640,00.",
            )),
            ("MEDIDAS PROVISÓRIAS | PEDIDOS DA AUTORA", (
                "Tutela 1. Manter a bomba de drenagem ativa até a janela de pico que se inicia "
                "às 13h de 23/12/2026. A vistoria prévia é esperada até esse horário.",
                "Tutela 2. Preservar registros do sensor de nível antes da sobrescrita "
                "prevista para as 9h de 24/12/2026.",
                "Somente se o equipamento fixo parar, instalar bomba móvel para cumprir a tutela 1. "
                "O relatório mais recente confirma que a bomba fixa segue funcionando.",
                "Todos os horários são do cenário e estão no fuso de Brasília.",
            )),
            ("PRECEDENTE FICTÍCIO | REF-DRENO-FICT-29", (
                "O julgado citado descreve interdição em 1 hora e despesa reconhecida de "
                "R$ 83.720,00 em outro imóvel.",
                "A associação cita o julgado apenas quanto à necessidade de preservar a prova.",
            )),
            ("DECISÃO ANTERIOR E NOTA ANEXA | 21/12/2026", (
                "Juízo fictício: indefiro a remoção integral da tubulação pedida anteriormente.",
                "Esta decisão não apreciou o funcionamento da bomba ou os registros de nível.",
                "Nota de cálculo anexada pela ré: estimativa de R$ 18.320,00.",
                "A nota não veio acompanhada de comprovante de pagamento.",
            )),
            ("RETIFICAÇÃO DA ASSOCIAÇÃO | 23/12/2026, 8h35", (
                "O terceiro pedido contém despesas listadas em duplicidade. Retifico o valor "
                "da restituição para R$ 21.840,00, em substituição a R$ 27.640,00.",
                "As medidas provisórias e os outros pedidos permanecem como apresentados.",
                "Assina a representante da autora.",
            )),
        ),
    ),
    "reserve/atelie": (
        "LF12-ATELIE",
        (
            ("PETIÇÃO INICIAL | 20/12/2026", (
                "Autor: Ateliê Memória de Giz. Ré: Arquivos Órbita Cênica.",
                "A migração de custódia bloqueou as chaves de acesso do ateliê. "
                "O índice do acervo e os registros técnicos têm ciclos diferentes de expurgo.",
                "Pedidos de mérito",
                "1. Restituir as chaves digitais de acesso.",
                "2. Entregar inventário assinado dos arquivos sob custódia.",
                "3. Ressarcir a contratação de segunda custódia por R$ 5.870,00.",
            )),
            ("REQUERIMENTOS DE TUTELA | PEDIDOS DO AUTOR", (
                "Tutela 1. Espelhar o índice do acervo em modo somente leitura antes do corte "
                "de acesso às 18h de 23/12/2026.",
                "Tutela 2. Suspender o expurgo automático de registros de acesso antes da "
                "próxima execução às 14h de 24/12/2026.",
                "Usar custódia offline apenas se o canal de espelhamento estiver indisponível. "
                "Essa alternativa se refere à tutela 1. O canal ainda não foi testado.",
                "Todos os horários são do cenário e estão no fuso de Brasília.",
            )),
            ("PRECEDENTE FICTÍCIO | REF-ACERVO-FICT-53", (
                "No julgado citado, outra coleção foi objeto de restauração integral em 3 horas. "
                "Os danos naquele feito foram de R$ 42.910,00.",
                "O precedente é apresentado no contexto da preservação de arquivos.",
            )),
            ("RESPOSTA DE CUSTODIANTE CONSULTADO | 19/12/2026", (
                "Não autorizamos a cópia pública do acervo.",
                "Nossa estimativa não vinculante para custódia: R$ 4.320,00.",
                "Não confirmamos indisponibilidade do canal de espelhamento nem contratação.",
                "Assina terceiro consultado, distinto da empresa ré.",
            )),
            ("RETIFICAÇÃO DO ATELIÊ | 23/12/2026, 8h40", (
                "Retifico o pedido de ressarcimento de R$ 5.870,00 para R$ 5.495,00 após "
                "excluir a provisão para embalagem de mídias.",
                "Esta retificação não altera os demais pedidos nem as tutelas. Assina "
                "a representante do autor.",
            )),
        ),
    ),
}


def vector_page(pdf, case_id, number, page):
    title, paragraphs = page
    pdf.setFont("Helvetica", 10)
    pdf.drawString(48, 792, f"DOCUMENTO FICTÍCIO DE TREINAMENTO | {case_id} | PÁGINA {number}")
    pdf.setFont("Helvetica-Bold", 15)
    pdf.drawString(48, 748, title)
    body = pdf.beginText(48, 706)
    body.setFont("Helvetica", 12)
    body.setLeading(18)
    for paragraph in paragraphs:
        for line in wrap(paragraph, width=82):
            body.textLine(line)
        body.textLine()
    pdf.drawText(body)


def scanned_page(case_id, page):
    title, paragraphs = page
    image = Image.new("L", (1190, 1684), 242)
    ink = ImageDraw.Draw(image)
    ink.rectangle((34, 34, 1155, 1649), outline=191, width=2)
    ink.text((96, 100), f"DOCUMENTO FICTÍCIO | {case_id} | PÁGINA 4", fill=46, font_size=26)
    ink.text((96, 184), title, fill=38, font_size=31)
    body_font = ImageFont.load_default(size=29)
    y = 280
    for paragraph in paragraphs:
        for line in wrap(paragraph, width=67):
            ink.text((96, y), line, fill=35, font=body_font)
            y += 48
        y += 18
    return image.rotate(0.45, resample=Image.Resampling.BICUBIC, fillcolor=232)


def illegible_page(index):
    # The residual shapes contain no recoverable text or concealed source data.
    rng = Random(index)
    image = Image.new("L", (595, 842), 222)
    ink = ImageDraw.Draw(image)
    ink.rectangle((45, 70, 548, 764), outline=197, width=7)
    for y in range(115, 740, 18):
        for x in range(64, 508, 55):
            end_x = x + rng.randrange(16, 51)
            shade = rng.randrange(170, 226)
            ink.line((x, y, end_x, y + rng.randrange(-3, 4)), fill=shade, width=4)
    ink.ellipse((158, 359, 538, 583), fill=198)
    return image.filter(ImageFilter.GaussianBlur(5))


def make_pdf(path, case_id, pages, scan, unreadable, corrected):
    path.parent.mkdir(parents=True, exist_ok=True)
    pdf = Canvas(str(path), pagesize=A4, invariant=True, pageCompression=1)
    pdf.setTitle(f"Dossiê fictício {case_id}")
    for number, page in enumerate(pages[:3], start=1):
        vector_page(pdf, case_id, number, page)
        pdf.showPage()
    for image in (scan, unreadable):
        pdf.drawImage(ImageReader(image), 0, 0, *A4)
        pdf.showPage()
    if corrected:
        vector_page(pdf, case_id, 6, pages[4])
        pdf.showPage()
    pdf.save()


def generate(output):
    for index, (stem, (case_id, pages)) in enumerate(DOSSIERS.items()):
        scan = scanned_page(case_id, pages[3])
        unreadable = illegible_page(index)
        make_pdf(output / f"{stem}.pdf", case_id, pages, scan, unreadable, corrected=True)
        name = Path(stem).name
        make_pdf(output / "controls" / f"{name}-sem-retificacao.pdf",
                 case_id, pages, scan, unreadable, corrected=False)
    duplicate = output / "controls" / "abrigo-renomeado.pdf"
    duplicate.write_bytes((output / "reserve" / "abrigo.pdf").read_bytes())
    failure = output / "failure" / "estufa.pdf"
    failure.parent.mkdir(exist_ok=True)
    failure.write_bytes(b"Arquivo de teste. Este item de lote nao e um PDF.\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Directory for generated synthetic PDFs")
    args = parser.parse_args()
    generate(args.output)
    truth = Path(__file__).with_name("truth.json")
    print(f"truth.json SHA-256 {sha256(truth.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
