"""Gera 36 digitalizações sintéticas inéditas e o gabarito independente v9.8."""

from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
import sys

from PIL import Image, ImageChops, ImageFilter
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v96"))
from holdout import (
    SCAN_DPI, SHADOW_PAGE, illumination, label, rasterize, shadow_form, smear_period,
    write_gold, write_scan,
)


# Campos fixados antes de ler qualquer transcrição. Mantemos os mesmos grupos
# da v9.7 para conferir data, quantia exata e a palavra "não" separadamente.
# Os contraexemplos imprimem duas vírgulas ou um identificador sem cifra.
SEPARATORS = (
    ("Transporte de expositores", "29/02/2008", "47.013,09", "A produção recebeu os expositores."),
    ("Reposição de corrimão", "07/01/2009", "6.307,45", "O condomínio não aprovou o serviço."),
    ("Locação de refletores", "19/03/2010", "31.790,62", "O almoxarife conferiu o material."),
    ("Retirada de entulho", "30/04/2011", "2.810,06", "A portaria não autorizou a retirada."),
    ("Taxa de encadernação", "06/05/2008", "18.803,27", "A biblioteca assinou o recebimento."),
    ("Lavagem de tapetes", "23/06/2009", "5.146,90", "A zeladoria não confirmou a lavagem."),
    ("Frete de divisórias", "11/07/2010", "70.265,08", "A transportadora confirmou a coleta."),
    ("Troca de fechaduras", "31/08/2011", "9.128,03", "A vistoria não aprovou a troca."),
    ("Remessa de aventais", "02/09/2008", "114.607,51", "O depósito recebeu os aventais."),
    ("Reparo de elevador", "27/10/2009", "3.570,64", "A manutenção não aprovou o laudo."),
    ("Aluguel de projetor", "14/11/2010", "28.093,70", "A contratante registrou a devolução."),
    ("Aferição de balança", "31/12/2011", "8.717,04", "A equipe não concluiu a aferição."),
)

SHADOWS = (
    ("Entrega de lonas", "31/01/2010", "769,03", "O encarregado conferiu as lonas."),
    ("Ajuste de registro hidráulico", "25/02/2011", "34.615,18", "A zeladoria não liberou o ajuste."),
    ("Instalação de persianas", "13/03/2008", "4.008,51", "A equipe registrou a instalação."),
    ("Aluguel de caixa térmica", "08/04/2009", "58.296,04", "A locadora não recebeu a devolução."),
    ("Coleta de luminárias", "29/05/2010", "6.404,82", "A triagem aceitou as luminárias."),
    ("Vistoria de ralos", "17/06/2011", "23.981,40", "A unidade não encerrou a vistoria."),
    ("Compra de terminais", "09/07/2008", "108.407,29", "A gerência aprovou a compra."),
    ("Serviço de desobstrução", "20/08/2009", "1.690,36", "A equipe não registrou o serviço."),
    ("Montagem de divisórias", "30/09/2010", "11.782,65", "A inspeção aceitou a montagem."),
    ("Devolução de escadas", "04/10/2011", "69.048,00", "A locadora não confirmou a devolução."),
    ("Revestimento de prateleiras", "18/11/2008", "7.209,14", "O marceneiro entregou os módulos."),
    ("Emissão de credenciais", "22/12/2009", "583,97", "A secretaria não emitiu as credenciais."),
    ("Conferência de exaustores", "03/01/2011", "43.857,31", "A manutenção aprovou os exaustores."),
    ("Higienização de cortinas", "28/02/2010", "5.498,02", "A administração não assinou o termo."),
    ("Conserto de catracas", "23/03/2009", "37.601,58", "A portaria recebeu as catracas."),
    ("Desmontagem de suportes", "12/04/2008", "64.027,13", "A produção não liberou os suportes."),
)

INVALID = (
    ("Tarifa de bobinagem", "07/05/2011", "4,017,86", "A oficina arquivou o protocolo."),
    ("Adicional de filtragem", "30/06/2010", "68,014,39", "A equipe não rubricou a ordem."),
    ("Rateio de impermeabilização", "24/07/2009", "7,213,05", "O conselho recebeu o comprovante."),
    ("Adiantamento de inspeção", "15/08/2008", "91,628,70", "A gerência não confirmou o adiantamento."),
)

CONTROLS = (
    ("Controle de chaves", "26/09/2009", None, "A portaria devolveu o molho de chaves."),
    ("Registro de custódia", "19/10/2010", None, "A portaria não devolveu o molho de chaves."),
    ("Conferência de selos", "29/11/2011", None, "A secretaria arquivou a folha de conferência."),
    ("Consulta ao arquivo", "10/12/2008", None, "A secretaria não arquivou a folha de conferência."),
)

# Reuso local da iluminação curva e do dano de pontuação da v9.6. A referência
# de segmentação orienta a variação de sombra, ruído e geometria, sem adotar
# código externo: https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html
PROFILES = (
    ("sombra-esquerda", 0.91, 0.18, 0.68, 63, 116, 68, 0.42),
    ("sombra-superior", 0.19, 0.91, 0.65, 68, 110, 65, 0.48),
    ("sombra-diagonal", -0.61, 0.65, 0.69, 67, 105, 61, 0.55),
    ("sombra-inferior", -0.24, -0.94, 0.71, 79, 98, 59, 0.63),
)


def receipt(case, index):
    title, date, printed, statement = case
    left = 61 + index % 3 * 15
    top = A4[1] - 166 - index % 4 * 29
    baseline = top - 64
    stream = BytesIO()
    page = canvas.Canvas(stream, pagesize=A4, invariant=True)
    page.setFillGray(0.16)
    page.setFont("Helvetica-Bold", 16)
    page.drawString(left, top, title)
    page.setStrokeGray(0.57)
    page.line(left, top - 13, A4[0] - left, top - 13)
    page.setFont("Courier", 14)
    date_label = ("Data do registro", "Data da ficha", "Data da conferência")[index % 3]
    page.drawString(left, top - 36, f"{date_label}: {date}")
    amount_label = ("Crédito registrado", "Valor apurado", "Total lançado")[index % 3]
    entry = f"{amount_label}: R$ {printed}" if printed else f"Protocolo: {814239 + index * 143:06}"
    page.drawString(left, baseline, entry)
    page.setFont("Courier", 13)
    page.drawString(left, baseline - 26, statement)
    page.setFont("Helvetica", 9)
    page.drawString(left, 57, "Via sintética para conferência interna")
    page.save()
    point = None
    if printed and "." in printed:
        prefix = entry.split(".", 1)[0]
        point = (left + stringWidth(prefix, "Courier", 14), baseline)
    return stream.getvalue(), point


def make_holdout_scan(case, group, index):
    if group == "sombra":
        profile = PROFILES[index % len(PROFILES)]
        name, _, _, _, _, dpi, quality, blur = profile
        paper = rasterize(shadow_form(case, index + 7), dpi)
        mask = illumination(paper.size, profile, index // len(PROFILES))
        shaded = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        return shaded, SHADOW_PAGE, quality, name

    source, point = receipt(case, index)
    paper = rasterize(source, SCAN_DPI)
    if group == "separador":
        smear_period(paper, point, index + 2)
        paper = paper.rotate((-0.4, 0.3, 0.6)[index % 3], Image.Resampling.BICUBIC, fillcolor=255)
        paper = paper.filter(ImageFilter.GaussianBlur((0.29, 0.34, 0.40)[index % 3]))
    return paper, A4, 67 + index % 3 * 3, group


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")

    gold = []
    groups = (
        ("separador", SEPARATORS),
        ("sombra", SHADOWS),
        ("invalid", INVALID),
        ("controle", CONTROLS),
    )
    for group, cases in groups:
        for index, case in enumerate(cases):
            _, date, printed, statement = case
            filename = f"{len(gold) + 1:02d}.pdf"
            paper, page_size, quality, label_group = make_holdout_scan(case, group, index)
            write_scan(paper, args.output / filename, page_size, quality)
            money = None if group == "invalid" else printed
            gold.append(dict(label(filename, money, date, statement, label_group), statement=statement))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
