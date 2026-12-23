"""Gera a amostra sintética de OCR monetário com sombras, sem rotação."""

from argparse import ArgumentParser
from contextlib import closing
from io import BytesIO
import json
from math import hypot
from pathlib import Path

import pypdfium2
from PIL import Image, ImageChops, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


# Gabarito fixado antes da avaliação. Uma cifra por página e quatro controles
# com identificadores numéricos, sem cifra. Centavos e separadores são exatos.
# https://ocr-d.de/en/spec/ocrd_eval
# https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir5129.pdf
CASES = (
    ("Ordem de devolução", "14/04/2023", "8.012,06", "A oficina não devolveu o adiantamento.", True),
    ("Apólice residencial", "22/01/2025", "18.012,06", "A seguradora registrou a indenização.", False),
    ("Caução de locação", "05/08/2022", "3.045,00", "A imobiliária não liberou a caução.", True),
    ("Nota de fornecimento", "29/03/2024", "61.380,17", "O fornecedor comprovou o recebimento.", False),
    ("Protocolo de vistoria", "16/06/2025", None, "A equipe arquivou a ficha de vistoria.", False),
    ("Conferência de cadastro", "30/09/2026", None, "O arquivo não continha a ficha cadastral.", True),
    ("Compra de insumos", "07/12/2023", "8.012,60", "O almoxarifado recebeu os insumos.", False),
    ("Assistência técnica", "23/02/2024", "9.730,81", "A empresa não comprovou a visita técnica.", True),
    ("Adiantamento de frete", "11/10/2022", "10.004,05", "A transportadora não enviou o recibo.", True),
    ("Recibo de armazenagem", "19/05/2026", "5.860,19", "O armazém confirmou a cobrança.", False),
    ("Locação de equipamento", "02/07/2023", "27.102,70", "O locatário não aprovou o reajuste.", True),
    ("Venda de mobiliário", "09/11/2025", "70.601,26", "A loja identificou o crédito na conta.", False),
    ("Repasse de condomínio", "27/08/2024", "1.909,91", "A administradora demonstrou o repasse.", False),
    ("Conserto de portão", "03/06/2022", "4.001,16", "O prestador não apresentou o laudo.", True),
    ("Solicitação de acesso", "25/01/2026", None, "A portaria confirmou o cadastro.", False),
    ("Revisão de medição", "28/02/2025", "63.507,09", "A contratante não aceitou a medição.", True),
    ("Reparo emergencial", "06/05/2023", "6.798,08", "A oficina não identificou o serviço.", True),
    ("Repasse de bilheteria", "13/12/2022", "51.022,41", "A produtora validou o repasse.", False),
    ("Revisão de orçamento", "21/09/2025", "99.993,99", "O cliente não assinou o orçamento.", True),
    ("Acerto de franquia", "10/04/2024", "100.006,10", "A seguradora confirmou o pagamento.", False),
    ("Aquisição de material", "26/10/2026", "2.003,30", "O condomínio registrou a aquisição.", False),
    ("Ajuste de mensalidade", "18/07/2022", "13.088,38", "A instituição não explicou o ajuste.", True),
    ("Recibo de consultoria", "04/03/2025", "43.114,47", "A contratante validou o recibo.", False),
    ("Registro de entrega", "20/11/2023", None, "A recepção não localizou o registro.", True),
)

# Pontos de origem e alcance normalizados. A sombra é suave e sua intensidade
# varia nos eixos, com o papel e o texto alinhados. A resolução é a do raster.
# https://tesseract-ocr.github.io/docs/tesseracticdar2007.pdf
PROFILES = (
    ("sombra-lateral", 132, 76, 0.10, 0.01, 0.47, 1.20, 100, 0.25),
    ("sombra-canto", 114, 68, 1.04, 0.36, 0.86, 0.74, 140, 0.45),
    ("sombra-dobra", 102, 58, 0.51, 0.53, 0.28, 0.96, 132, 0.60),
    ("sombra-ampla", 93, 52, 0.36, 0.72, 0.95, 0.85, 154, 0.68),
)

# Formato compacto de formulário, em pontos. As fontes-base são do ReportLab.
PAGE_SIZE = (448, 552)
STYLES = (
    ("Times-Bold", "Times-Roman", "Times-Italic", 11),
    ("Helvetica-BoldOblique", "Helvetica", "Helvetica-Bold", 10),
    ("Courier-Bold", "Courier", "Courier-Bold", 11),
)


def form(case, index):
    title, date, money, statement, _ = case
    heading_font, body_font, field_font, text_size = STYLES[index % len(STYLES)]
    serial = f"{684127 + index * 1723:06d}"
    label, value = ("Valor registrado", f"R$ {money}") if money else ("Registro interno", serial)
    output = BytesIO()
    page = canvas.Canvas(output, pagesize=PAGE_SIZE, invariant=1)
    page.setFillGray(0.22 if index % 3 == 1 else 0.13)
    page.setFont(body_font, 9)
    page.drawString(44, 493, "CONFERÊNCIA DE DOCUMENTOS")
    page.setFont(heading_font, 17)
    page.drawString(44, 458, title)
    page.setStrokeGray(0.62)
    page.setLineWidth(0.45)
    page.line(44, 444, 404, 444)

    position = index % len(STYLES)
    if position == 0:
        page.setFont(body_font, text_size)
        page.drawString(44, 417, f"Data do registro: {date}")
        page.drawString(44, 383, statement)
        page.setFont(field_font, text_size + 1)
        page.drawString(44, 349, f"{label}: {value}")
    elif position == 1:
        page.roundRect(44, 337, 360, 84, 4)
        page.setFont(body_font, text_size)
        page.drawString(55, 398, "Data do registro")
        page.drawString(237, 398, label)
        page.setFont(field_font, text_size + 1)
        page.drawString(55, 372, date)
        page.drawString(237, 372, value)
        page.setFont(body_font, text_size)
        page.drawString(44, 301, statement)
    else:
        page.setFont(body_font, text_size)
        page.drawString(44, 404, f"Data do registro: {date}")
        page.drawString(44, 343, statement)
        page.drawRightString(404, 297, label)
        page.setFont(field_font, text_size + 1)
        page.drawRightString(404, 279, value)

    page.setFont(body_font, 8)
    page.drawString(44, 73, "Material sintético para conferência")
    page.save()
    return output.getvalue()


def illumination(size, profile, index):
    _, _, _, center_x, center_y, span_x, span_y, depth, _ = profile
    # Pequeno deslocamento entre documentos do mesmo grupo, sem mover o texto.
    center_x += (index // len(PROFILES) - 2) * 0.025
    width, height = 64, 80
    tones = bytearray()
    for row in range(height):
        dy = (row / (height - 1) - center_y) / span_y
        for column in range(width):
            dx = (column / (width - 1) - center_x) / span_x
            distance = min(1.0, hypot(dx, dy))
            fade = 1.0 - distance * distance * (3.0 - 2.0 * distance)
            tones.append(round(248 - depth * fade))
    return Image.frombytes("L", (width, height), bytes(tones)).resize(size, Image.Resampling.BICUBIC)


def save_scan(source, destination, profile, index):
    _, dpi, quality, _, _, _, _, _, blur = profile
    with pypdfium2.PdfDocument(source) as document, closing(document[0]) as page:
        with closing(page.render(scale=dpi / 72, grayscale=True)) as raster:
            paper = raster.to_pil().convert("L")
    shaded = ImageChops.multiply(paper, illumination(paper.size, profile, index))
    scanned = shaded.filter(ImageFilter.GaussianBlur(blur))
    jpeg = BytesIO()
    scanned.save(jpeg, format="JPEG", quality=quality)
    pdf = canvas.Canvas(str(destination), pagesize=PAGE_SIZE, invariant=1)
    pdf.drawImage(ImageReader(jpeg), 0, 0, *PAGE_SIZE)
    pdf.save()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")

    gold = []
    for index, case in enumerate(CASES):
        _, date, money, _, negative = case
        profile = PROFILES[index % len(PROFILES)]
        filename = f"{index + 1:02d}.pdf"
        save_scan(form(case, index), args.output / filename, profile, index)
        gold.append(dict(file=filename, money=money, date=date, negative=negative, group=profile[0]))
    (args.output / "gold.json").write_text(json.dumps(gold, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
