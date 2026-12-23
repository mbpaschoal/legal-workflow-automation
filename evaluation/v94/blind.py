"""Gere uma reserva sintética de PDFs e rótulos fixos para avaliação de OCR."""

from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
import json

import pypdfium2
from PIL import Image, ImageChops
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


# Assunto, lançamento, data e conclusão. Datas, quantias e frases são fictícias.
CASES = (
    ("Tarifa de manutenção", "Cesta mensal", "18/02/2023", "64,29", "A cliente não reconheceu a tarifa.", True),
    ("Transferência entre contas", "Crédito transferido", "07/11/2024", "6.083,17", "O titular confirmou a transferência.", False),
    ("Saque em terminal", "Saque registrado", "24/07/2025", "380,54", "O banco confirmou o registro do terminal.", False),
    ("Depósito identificado", "Depósito processado", "09/01/2022", "2.749,36", "O depósito não constava no extrato inicial.", True),
    ("Pagamento de boleto", "Parcela recebida", "12/03/2026", "793,82", "A parcela foi liquidada dentro do prazo.", False),
    ("Cartão virtual", "Compra questionada", "27/05/2023", "142,09", "A titular não autorizou a compra.", True),
    ("Crédito consignado", "Prestação registrada", "15/08/2024", "1.064,73", "O tomador não recebeu o aviso de débito.", True),
    ("Reembolso de compra", "Estorno creditado", "03/10/2025", "509,68", "A loja confirmou o crédito em conta.", False),
    ("Cobrança em duplicidade", "Segundo débito", "28/06/2022", "3.821,46", "O extrato não indicava o cancelamento.", True),
    ("Portabilidade salarial", "Repasse recebido", "05/04/2024", "4.717,25", "A instituição recebeu o repasse salarial.", False),
    ("Ajuste de cheque", "Compensação registrada", "19/09/2023", "875,63", "A compensação ocorreu após a conferência.", False),
    ("Acordo de renegociação", "Entrada do acordo", "08/12/2026", "2.568,31", "O cliente não assinou o termo de acordo.", True),
    ("Débito em conta conjunta", "Serviço cobrado", "21/07/2024", "246,57", "O cotitular confirmou a contratação.", False),
    ("Encargos sobre limite", "Encargo apurado", "11/05/2025", "98,04", "A agência não esclareceu a origem do encargo.", True),
    ("Remessa internacional", "Remessa convertida", "16/02/2022", "9.152,78", "O comprovante não trazia a moeda original.", True),
    ("Resgate de aplicação", "Crédito do resgate", "29/08/2023", "7.394,20", "A correntista solicitou o resgate antecipado.", False),
    ("Pix agendado", "Envio programado", "06/01/2025", "638,71", "O envio não apareceu no histórico daquele dia.", True),
    ("Seguro associado ao cartão", "Prêmio registrado", "14/10/2026", "185,43", "A titular confirmou a adesão ao seguro.", False),
    ("Liquidação do contrato", "Saldo quitado", "23/04/2022", "5.437,81", "A cooperativa emitiu a confirmação de quitação.", False),
    ("Cobrança no encerramento", "Tarifa lançada", "17/11/2025", "314,96", "A cliente não aceitou a tarifa de encerramento.", True),
    ("Consulta de protocolo", "Protocolo 704153", "02/06/2026", None, "A agência apresentou o registro do atendimento.", False),
    ("Pedido de segunda via", "Solicitação 862019", "26/03/2024", None, "O cliente não recebeu a segunda via.", True),
    ("Atualização cadastral", "Referência 590872", "13/12/2025", None, "A agência não encontrou o termo de atualização.", True),
    ("Cadastro de beneficiário", "Chamado 971460", "31/01/2023", None, "A equipe concluiu a validação do cadastro.", False),
)

# Grupo, DPI, inclinação em graus, sombra máxima e qualidade JPEG.
PROFILES = (
    ("referencia", 135, 0, 0, 91),
    ("sombra", 120, 0, 67, 74),
    ("inclinacao", 108, 2.4, 0, 77),
    ("combinado", 90, 3.6, 53, 49),
)
FONTS = ("Helvetica", "Times-Roman", "Courier")
INK = HexColor("#222830")


def layout(case, index):
    subject, label, date, money, sentence, _ = case
    font = FONTS[(index // 4) % len(FONTS)]
    size = 12 + (index // 4) % 4
    left = 56 + (index % 3) * 14
    top = 130 + (index // 4) * 31
    width, height = A4
    source = BytesIO()
    pdf = canvas.Canvas(source, pagesize=A4, invariant=True)
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(left, height - top, subject)
    pdf.setStrokeColor(HexColor("#78848e"))
    pdf.line(left, height - top - 13, width - left, height - top - 13)
    pdf.setFont(font, size)
    operation = f"{label}: R$ {money}" if money is not None else label
    entries = (f"Data do registro: {date}", operation, sentence)
    if (index // 4) % 2:
        entries = (operation, sentence, entries[0])
    for offset, entry in enumerate(entries, start=1):
        pdf.drawString(left, height - top - 8 - offset * 25, entry)
    if index % 3 != 1:
        pdf.saveState()
        pdf.translate(width - 155, 108)
        pdf.rotate(-13 + (index % 3) * 9)
        pdf.setStrokeColor(HexColor("#805467"))
        pdf.setFillColor(HexColor("#805467"))
        pdf.roundRect(-43, -12, 86, 24, 3)
        pdf.setFont("Helvetica-Bold", 9)
        pdf.drawCentredString(0, -3, "CONFERIDO")
        pdf.restoreState()
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(left, 55, "Amostra bancária fictícia")
    pdf.showPage()
    pdf.save()
    return source.getvalue()


def scanned_pdf(source, path, profile, index):
    _, dpi, angle, shadow, quality = profile
    with pypdfium2.PdfDocument(source) as document:
        page = document[0]
        bitmap = page.render(scale=dpi / 72)
        image = bitmap.to_pil().convert("RGB")
        bitmap.close()
        page.close()

    if shadow:
        strip = Image.new("L", (9, 1))
        levels = [255 - shadow * step * step // 64 for step in range(9)]
        strip.putdata(levels if (index // 4) % 2 else levels[::-1])
        mask = strip.resize(image.size, Image.Resampling.BILINEAR).convert("RGB")
        image = ImageChops.multiply(image, mask)
    if angle:
        rotation = angle if (index // 4) % 2 else -angle
        image = image.rotate(rotation, Image.Resampling.BICUBIC, fillcolor="white")

    jpeg = BytesIO()
    image.save(jpeg, format="JPEG", quality=quality, optimize=True)
    jpeg.seek(0)
    pdf = canvas.Canvas(str(path), pagesize=A4, invariant=True)
    pdf.drawImage(ImageReader(jpeg), 0, 0, width=A4[0], height=A4[1])
    pdf.showPage()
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
        _, _, date, money, _, negative = case
        profile = PROFILES[index % len(PROFILES)]
        filename = f"{index + 1:02}.pdf"
        scanned_pdf(layout(case, index), args.output / filename, profile, index)
        gold.append(dict(file=filename, money=money, date=date, negative=negative, group=profile[0]))
    (args.output / "gold.json").write_text(json.dumps(gold, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
