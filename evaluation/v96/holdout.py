"""Gera a reserva inédita e o gabarito fixo da avaliação monetária v9.6."""

from argparse import ArgumentParser
from pathlib import Path
import sys

from PIL import ImageChops, ImageDraw, ImageFilter
from reportlab.lib.pagesizes import A4

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v95"))
from broad import illumination
from fixtures import SCAN_DPI, SHADOW_PAGE, label, rasterize, separator_form, shadow_form, write_gold, write_scan


# Assunto, data, cifra impressa e frase. A cifra esperada nos controles é nula.
# Comparação exata por campo e papéis distintos para os separadores no formato pt-BR.
# https://ocr-d.de/en/spec/ocrd_eval
# https://www.unicode.org/cldr/charts/49/summary/pt.html
SEPARATORS = (
    ("Ressarcimento de postagem", "08/01/2026", "3.407,29", "A unidade validou a despesa."),
    ("Troca de revestimento", "23/02/2022", "27.051,08", "A oficina não aceitou o serviço."),
    ("Limite de abastecimento", "14/03/2025", "6.039,15", "A equipe aprovou o limite."),
    ("Saldo de compensação", "29/04/2023", "105.218,73", "A comissão não aceitou a compensação."),
    ("Atendimento de plantão", "06/05/2024", "8.751,04", "A unidade registrou o chamado."),
    ("Bonificação de balcão", "18/06/2026", "42.046,50", "A supervisora não confirmou a bonificação."),
    ("Prestação de marcenaria", "04/07/2022", "2.665,31", "A locadora confirmou o reparo."),
    ("Substituição de peças", "22/08/2024", "73.812,06", "A equipe não recebeu as peças."),
    ("Aluguel de mobiliário", "11/09/2023", "13.557,92", "A recepção documentou a retirada."),
    ("Renovação de assinatura", "28/10/2025", "9.628,01", "A secretaria não validou a renovação."),
    ("Aporte de manutenção", "17/11/2024", "54.679,66", "O conselho aprovou a proposta."),
    ("Adicional de armazenagem", "03/12/2022", "1.806,43", "A empresa não confirmou o adicional."),
)

SHADOWS = (
    ("Ajuste de climatização", "13/02/2024", "12.463,02", "A empresa comprovou o ajuste."),
    ("Recarga de cartão", "07/03/2022", "846,73", "O caixa não localizou o pedido."),
    ("Emissão de certificado", "25/04/2025", "4.503,12", "O setor enviou o certificado."),
    ("Retirada de caçamba", "09/05/2023", "31.739,84", "A contratante não autorizou a retirada."),
    ("Recolhimento de parcela", "21/06/2024", "98.415,07", "A equipe confirmou a parcela."),
    ("Revisão de sinalização", "16/07/2025", "7.012,46", "A inspeção não aprovou a revisão."),
    ("Fechamento de patrocínio", "27/08/2026", "116.082,13", "A associação arquivou o termo."),
    ("Inscrição em oficina", "02/09/2022", "361,90", "A secretaria não recebeu a inscrição."),
    ("Depósito para reparo", "20/10/2024", "5.197,28", "A oficina conferiu o depósito."),
    ("Compra de material elétrico", "12/11/2025", "63.740,00", "A equipe não liberou a compra."),
    ("Cota de traslado", "24/12/2023", "36.819,05", "A recepção documentou o traslado."),
    ("Devolução de caução", "31/01/2023", "8.406,22", "A locadora não assinou a devolução."),
    ("Acréscimo de locomoção", "10/02/2026", "4.764,15", "A unidade aprovou o acréscimo."),
    ("Diária de oficina", "30/03/2024", "935,06", "A contratante não confirmou a diária."),
    ("Insumos para embalagem", "05/04/2022", "22.461,86", "O setor registrou a entrada."),
    ("Recuperação de equipamento", "19/05/2026", "78.603,71", "A empresa não autorizou a troca."),
)

INVALID = (
    ("Tarifa de recolhimento", "15/06/2025", "5,431,02", "A equipe encontrou a via."),
    ("Encargo de manobra", "26/07/2023", "43,068,57", "A portaria não liberou a manobra."),
    ("Acerto de conferência", "08/08/2022", "2,709,14", "O setor registrou o acerto."),
    ("Parcela de fornecedores", "17/09/2026", "87,324,60", "A supervisora não rubricou a ficha."),
)

CONTROLS = (
    ("Relato de ocupação", "03/10/2022", None, "A equipe verificou o registro."),
    ("Catálogo de peças", "22/11/2023", None, "A oficina não atualizou o catálogo."),
    ("Licença de entrada", "14/12/2025", None, "A portaria registrou a visita."),
    ("Ficha de devolução", "28/01/2024", None, "A unidade não enviou o formulário."),
)

# Perfis mais escuros que os da regressão ampla v9.5. A função interna
# illumination gera uma transição curva, com variação entre formulários.
# https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html#binarisation
SHADOW_PROFILES = (
    ("sombra-esquerda", 1.00, -0.12, 0.62, 64, 124, 73, 0.33),
    ("sombra-superior", 0.15, 1.00, 0.67, 70, 112, 67, 0.43),
    ("sombra-diagonal", -0.70, 0.62, 0.61, 76, 102, 61, 0.52),
    ("sombra-inferior", 0.20, -1.00, 0.68, 81, 96, 57, 0.60),
)


def smear_period(paper, point, index):
    scale = SCAN_DPI / 72
    left, baseline = point
    x = round(left * scale)
    y = round((A4[1] - baseline) * scale)
    cell = paper.crop((x, y - 6, x + 14, y + 2))
    ink = cell.point(lambda tone: 255 if tone < 145 else 0).getbbox()
    if ink is None:
        raise ValueError("o ponto de milhar não está presente no raster original")
    _, _, right, bottom = ink
    start_x = x + right - 2
    start_y = y - 6 + bottom - 1
    draw = ImageDraw.Draw(paper)
    tail_length = 3 + index % 3
    for step in range(1, tail_length + 1):
        offset = step // 2
        tone = 48 + 18 * step + 9 * (index % 4)
        draw.point((start_x - offset, start_y + step), fill=tone)
        draw.point((start_x - offset + 1, start_y + step), fill=tone + 29)


def make_scan(case, group, index):
    if group == "sombra":
        profile = SHADOW_PROFILES[index % len(SHADOW_PROFILES)]
        name, _, _, _, _, dpi, quality, blur = profile
        paper = rasterize(shadow_form(case, index), dpi)
        mask = illumination(paper.size, profile, index // len(SHADOW_PROFILES))
        paper = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        return paper, SHADOW_PAGE, quality, name

    title, date, printed, statement = case
    source, point = separator_form(title, printed, date, statement, index)
    paper = rasterize(source, SCAN_DPI)
    if group == "separador":
        smear_period(paper, point, index)
    return paper, A4, 72 + index % 3 * 4, group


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
            paper, page_size, quality, label_group = make_scan(case, group, index)
            write_scan(paper, args.output / filename, page_size, quality)
            money = None if group == "invalid" else printed
            gold.append(label(filename, money, date, statement, label_group))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
