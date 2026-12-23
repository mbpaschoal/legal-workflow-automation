"""Gera dois lotes inéditos de PDFs sintéticos para a avaliação monetária."""

from argparse import ArgumentParser
from contextlib import closing
from io import BytesIO
import json
from math import hypot
from pathlib import Path

import pypdfium2
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


# Gabarito fixo antes de executar o OCR. Cada caso contém assunto, data,
# cifra e frase. Os controles usam identificadores no lugar da cifra.
SHADOWS = (
    ("Compra de ferramentas", "06/02/2025", "1.029,08", "A equipe conferiu a entrega."),
    ("Reserva de auditório", "13/06/2024", "24.018,61", "A associação não confirmou a reserva."),
    ("Serviço de montagem", "28/03/2023", "5.706,00", "O montador apresentou o recibo."),
    ("Revisão de cadastro", "09/12/2026", None, "A equipe não localizou a ficha."),
    ("Venda de balcão", "12/09/2024", "36.048,10", "A cooperativa validou o registro."),
    ("Reparo de calçada", "21/01/2025", "7.012,03", "A empresa não reconheceu a cobrança."),
    ("Diária de depósito", "17/04/2022", "50.108,52", "O síndico autorizou o lançamento."),
    ("Conferência de bagagem", "20/08/2023", "2.668,09", "A agência não confirmou a entrega."),
    ("Pedido de iluminação", "04/07/2024", "43.002,18", "O setor registrou o pedido."),
    ("Mudança de sala", "19/03/2026", "8.017,87", "A administração não aceitou o ajuste."),
    ("Protocolo de pesquisa", "15/05/2022", None, "O setor registrou a consulta."),
    ("Aquisição de capas", "23/11/2023", "15.301,26", "O setor não autorizou a recompra."),
    ("Aluguel de caixas", "30/01/2024", "9.004,57", "O locador confirmou a devolução."),
    ("Licença de impressão", "05/06/2026", "63.017,70", "A editora não terminou a conferência."),
    ("Entrega de uniformes", "22/04/2025", "38.417,06", "A contratante comprovou a entrega."),
    ("Reembolso de refeição", "18/07/2022", "3.095,80", "A secretaria não encontrou o recibo."),
    ("Programa de visitas", "11/10/2026", None, "A comissão recebeu a agenda."),
    ("Divisão de despesas", "02/08/2025", "64.080,16", "O conselho não aprovou o rateio."),
    ("Encargos de locação", "27/11/2022", "110.005,91", "A locadora confirmou o lançamento."),
    ("Obra de conservação", "14/07/2023", "4.196,60", "A contratante não assinou o termo."),
    ("Mutirão de acervo", "26/03/2025", "28.400,97", "A equipe encerrou a conferência."),
    ("Custos de higienização", "03/02/2024", "6.073,01", "A gestão não aprovou o acréscimo."),
    ("Remessa de catálogos", "16/08/2026", "81.093,13", "O destinatário confirmou a remessa."),
    ("Comunicado de entrada", "07/10/2025", None, "A portaria não recebeu a lista."),
)

# O campo impresso é fixo. Pontos dos casos válidos recebem um risco depois
# da rasterização. A vírgula adicional dos casos inválidos existe no original.
SEPARATORS = (
    ("Recibo de embalagem", "7.324,05"),
    ("Débito de estacionamento", "31.008,67"),
    ("Repasse de vendas", "5.281,36"),
    ("Histórico de acesso", None),
    ("Adiantamento de mudança", "16.804,03"),
    ("Devolução de garantia", "2.046,75"),
    ("Acerto de serviço remoto", "41,102,08"),
    ("Ajuste de consignação", "4.019,80"),
    ("Estorno de encomenda", "20.303,97"),
    ("Repasse de patrocínio", "3.913,28"),
    ("Pagamento de reserva", "8.702,43"),
    ("Registro de autenticação", None),
    ("Cobrança de condomínio", "90.016,07"),
    ("Entrega de kit técnico", "7.015,60"),
    ("Transferência de custódia", "10,234,50"),
    ("Devolução de material", "1.807,09"),
    ("Adiantamento de diária", "15.082,70"),
    ("Revisão de franquia", "60.808,00"),
    ("Entrada de locação", "4.002,61"),
    ("Solicitação de acesso", None),
    ("Tarifa de manuseio", "72.008,85"),
    ("Crédito de premiação", "3.080,07"),
    ("Pedido de reembolso", "6,614,73"),
    ("Ajuste de frete", "9.146,12"),
    ("Regularização de apólice", "11.009,01"),
    ("Ordem de fornecimento", "24.060,09"),
    ("Cota de divulgação", "8.011,10"),
    ("Confirmação de cadastro", None),
    ("Acerto de locação", "12.597,74"),
    ("Devolução de saldo", "51.033,19"),
    ("Compensação de crédito", "3,057,45"),
    ("Baixa de adiantamento", "7.946,06"),
    ("Retenção de serviço", "57.092,41"),
    ("Parcela de agenciamento", "100.260,04"),
    ("Transferência de reserva", "2.803,62"),
    ("Desembolso de agenda", "33.076,56"),
)

SHADOW_PAGE = (448, 552)
# Nome, intensidade, centro e raio relativo em cada eixo.
SHADOW_PROFILES = (
    ("sombra-lateral", 152, 0.12, 0.42, 0.59, 1.30),
    ("sombra-diagonal", 163, 0.72, 0.38, 0.85, 0.90),
    ("sombra-dobra", 174, 0.66, 0.47, 0.28, 1.10),
    ("sombra-ampla", 166, 0.52, 0.51, 0.94, 0.78),
)
FORM_FONTS = ("Times-Roman", "Helvetica", "Courier")
SCAN_DPI = 120


def rasterize(source, dpi):
    with pypdfium2.PdfDocument(source) as document, closing(document[0]) as page:
        with closing(page.render(scale=dpi / 72, grayscale=True)) as bitmap:
            return bitmap.to_pil().copy()


def write_scan(paper, path, page_size, quality):
    jpeg = BytesIO()
    paper.save(jpeg, format="JPEG", quality=quality, optimize=True)
    pdf = canvas.Canvas(str(path), pagesize=page_size, invariant=True)
    pdf.drawImage(ImageReader(jpeg), 0, 0, *page_size)
    pdf.save()


def shadow_form(case, index):
    title, date, money, statement = case
    font = FORM_FONTS[index % len(FORM_FONTS)]
    label, value = ("Valor apurado", f"R$ {money}") if money else ("Registro", f"{285013 + index * 714:06}")
    stream = BytesIO()
    page = canvas.Canvas(stream, pagesize=SHADOW_PAGE, invariant=True)
    page.setFillGray(0.18)
    page.setFont(font, 9)
    page.drawString(42, 490, "FICHA DE CONFERÊNCIA")
    page.setFont("Helvetica-Bold", 18)
    page.drawString(42, 458, title)
    page.setStrokeGray(0.55)
    page.setLineWidth(0.4)
    field_left = 56 + 94 * (index % 3)
    field_top = 384 - 24 * (index % 3)
    page.roundRect(42, field_top - 59, 364, 80, 4)
    page.setFont(font, 11)
    page.drawString(42, 418, f"Data do registro: {date}")
    page.drawString(field_left, field_top, label)
    page.setFont(font, 13)
    page.drawString(field_left, field_top - 26, value)
    page.setFont(font, 11)
    page.drawString(42, field_top - 93, statement)
    page.setFont("Helvetica", 9)
    page.drawString(42, 62, "Formulário sintético de conferência")
    page.save()
    return stream.getvalue()


def shadow_mask(size, profile, index):
    _, strength, center_x, center_y, reach_x, reach_y = profile
    center_y += 0.018 * (index // len(SHADOW_PROFILES) - 2)
    width, height = 64, 80
    tones = bytearray()
    for row in range(height):
        dy = row / (height - 1) - center_y
        for column in range(width):
            dx = column / (width - 1) - center_x
            radius = min(1, hypot((dx + 0.38 * dy) / reach_x, dy / reach_y))
            tones.append(round(249 - strength * (1 - radius**2) ** 2))
    return Image.frombytes("L", (width, height), bytes(tones)).resize(size, Image.Resampling.BICUBIC)


def separator_form(title, printed, date, statement, index):
    left = 56 + (index % 3) * 14
    top = A4[1] - 172 - (index % 4) * 28
    baseline = top - 61
    stream = BytesIO()
    page = canvas.Canvas(stream, pagesize=A4, invariant=True)
    page.setFillGray(0.15)
    page.setFont("Helvetica-Bold", 16)
    page.drawString(left, top, title)
    page.setStrokeGray(0.55)
    page.line(left, top - 13, A4[0] - left, top - 13)
    page.setFont("Courier", 14)
    page.drawString(left, top - 35, f"Data do registro: {date}")
    entry = f"Crédito processado: R$ {printed}" if printed else f"Registro interno: {960107 + index * 87:06}"
    page.drawString(left, baseline, entry)
    for row, line in enumerate(simpleSplit(statement, "Courier", 14, A4[0] - 2 * left)):
        page.drawString(left, top - 86 - 19 * row, line)
    page.setFont("Helvetica", 9)
    page.drawString(left, 55, "Comprovante sintético de conferência")
    page.save()
    point = None
    if printed and "." in printed:
        prefix = entry.split(".", 1)[0]
        point = (left + stringWidth(prefix, "Courier", 14), baseline)
    return stream.getvalue(), point


def damage_period(paper, point, index):
    scale = SCAN_DPI / 72
    left, baseline = point
    x = round(left * scale)
    y = round((A4[1] - baseline) * scale)
    cell = paper.crop((x, y - 6, x + 14, y + 2))
    ink = cell.point(lambda tone: 255 if tone < 145 else 0).getbbox()
    if ink is None:
        raise ValueError("o ponto de milhar não está no raster original")
    _, _, right, bottom = ink
    start_x = x + right - 1
    start_y = y - 6 + bottom - 1
    draw = ImageDraw.Draw(paper)
    # Vestígio de digitalização com metade da densidade do traço original.
    draw.point((start_x, start_y + 1), fill=102 + 12 * (index % 4))
    draw.point((start_x - 1, start_y + 2), fill=127 + 12 * (index % 4))
    draw.point((start_x - 1, start_y + 3), fill=168 + 12 * (index % 4))


def label(filename, money, date, statement, group):
    return dict(file=filename, money=money, date=date, negative=" não " in statement, group=group)


def write_gold(directory, gold):
    (directory / "gold.json").write_text(json.dumps(gold, indent=2) + "\n", encoding="utf-8")


def generate_shadows(directory):
    directory.mkdir()
    gold = []
    for index, case in enumerate(SHADOWS):
        _, date, money, statement = case
        profile = SHADOW_PROFILES[index % len(SHADOW_PROFILES)]
        filename = f"{index + 1:02}.pdf"
        paper = rasterize(shadow_form(case, index), (129, 118, 105, 94)[index % 4])
        paper = ImageChops.multiply(paper, shadow_mask(paper.size, profile, index))
        paper = paper.filter(ImageFilter.GaussianBlur((0.24, 0.40, 0.52, 0.62)[index % 4]))
        write_scan(paper, directory / filename, SHADOW_PAGE, (78, 70, 62, 54)[index % 4])
        gold.append(label(filename, money, date, statement, profile[0]))
    write_gold(directory, gold)


def generate_separators(directory):
    directory.mkdir()
    gold = []
    for index, (title, printed) in enumerate(SEPARATORS):
        date = f"{1 + index * 11 % 28:02}/{1 + index * 7 % 12:02}/{2022 + index % 5}"
        statement = "O operador confirmou o registro." if index % 2 else "O operador não autorizou o registro."
        source, point = separator_form(title, printed, date, statement, index)
        paper = rasterize(source, SCAN_DPI)
        if point is not None:
            damage_period(paper, point, index)
        strip = Image.new("L", (9, 1))
        levels = [255 - 64 * step * step // 64 for step in range(9)]
        strip.putdata(levels if index % 2 else levels[::-1])
        paper = ImageChops.multiply(paper, strip.resize(paper.size, Image.Resampling.BILINEAR))
        filename = f"{index + 1:02}.pdf"
        write_scan(paper, directory / filename, A4, 74)
        group = "separador" if point is not None else ("invalid" if printed else "controle")
        money = printed if point is not None else None
        gold.append(label(filename, money, date, statement, group))
    write_gold(directory, gold)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")
    generate_shadows(args.output / "shadows")
    generate_separators(args.output / "separators")


if __name__ == "__main__":
    main()
