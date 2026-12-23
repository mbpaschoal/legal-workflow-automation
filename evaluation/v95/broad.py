"""Gera a segunda reserva sintética de OCR monetário com sombras amplas."""

from argparse import ArgumentParser
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

from fixtures import SHADOW_PAGE, label, rasterize, shadow_form, write_gold, write_scan


# Gabarito fixo e independente do OCR. Cada grupo terá um controle com
# identificador numérico no lugar da quantia. Centavos e separadores são exatos.
# https://ocr-d.de/en/spec/ocrd_eval
CASES = (
    ("Reparo de ventilação", "15/03/2024", "2.019,07", "A oficina confirmou o conserto."),
    ("Crédito de lavanderia", "27/08/2025", "34.027,94", "A gerência não identificou o comprovante."),
    ("Limpeza de fachada", "09/10/2023", "7.261,00", "O prestador comprovou a limpeza."),
    ("Acerto de plantão", "24/06/2026", "96.080,15", "A supervisão não registrou a escala."),
    ("Conferência de inventário", "18/11/2022", None, "A equipe localizou a lista."),
    ("Reposição de vidros", "05/05/2023", "2.019,70", "O cliente não aprovou a reposição."),
    ("Serviço de calibração", "16/07/2024", "10.861,03", "A contratante recebeu o certificado."),
    ("Retenção de garantia", "02/04/2025", "8.451,18", "A administradora não explicou a retenção."),
    ("Fechamento de turno", "10/09/2022", "1.671,98", "A gerente conferiu o lançamento."),
    ("Registro de montagem", "20/02/2026", None, "A produção não localizou a ficha."),
    ("Pedido de transporte", "25/01/2024", "62.017,21", "A transportadora validou o frete."),
    ("Cancelamento de pacote", "03/06/2023", "13.141,80", "A fornecedora não aprovou a devolução."),
    ("Vistoria de equipamento", "30/08/2024", "11.400,06", "A prestadora confirmou a vistoria."),
    ("Ajuste de franquia", "12/04/2022", "89.614,10", "A seguradora não assinou o ajuste."),
    ("Protocolo de agenda", "21/12/2025", None, "A coordenação confirmou a inscrição."),
    ("Diária de hospedagem", "07/07/2023", "6.382,59", "A recepção não localizou o recibo."),
    ("Repasse de lavanderia", "29/03/2026", "102.318,44", "A cooperativa confirmou o repasse."),
    ("Devolução de sinal", "13/10/2024", "9.632,05", "O locador não devolveu o sinal."),
    ("Reposição de estoque", "19/01/2026", "21.071,12", "A loja confirmou a reposição."),
    ("Inspeção de sala", "11/08/2022", None, "A supervisora não aprovou o laudo."),
    ("Aferição de consumo", "06/05/2025", "18.038,81", "A equipe validou a medição."),
    ("Cobrança de coleta", "28/02/2023", "76.816,08", "O cliente não reconheceu a coleta."),
    ("Recibo de tradução", "17/09/2026", "5.501,09", "A contratante recebeu o recibo."),
    ("Taxa de expedição", "26/11/2024", "40.743,60", "A distribuidora não explicou a cobrança."),
)

# Nome, pesos da posição (em coordenadas normalizadas a partir do topo),
# centro da transição, intensidade da sombra, DPI, JPEG e desfoque tipográfico.
# https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html#binarisation
PROFILES = (
    ("sombra-ampla-esquerda", 1.00, 0.00, 0.49, 88, 126, 77, 0.24),
    ("sombra-ampla-superior", 0.00, 1.00, 0.49, 95, 116, 71, 0.38),
    ("sombra-ampla-diagonal-inferior", 0.62, -0.38, 0.55, 102, 105, 64, 0.51),
    ("sombra-ampla-diagonal-direita", -0.65, 0.35, 0.56, 109, 96, 58, 0.60),
)


def illumination(size, profile, variation):
    _, weight_x, weight_y, center, dark_tone, _, _, _ = profile
    center += (variation - 2.5) * 0.014
    width, height = 64, 80
    tones = bytearray()
    for row in range(height):
        y = row / (height - 1)
        for column in range(width):
            x = column / (width - 1)
            # A curvatura e o deslocamento evitam uma fronteira retilínea fixa.
            position = weight_x * (x - 0.5) + weight_y * (y - 0.5) + 0.5
            position += 0.24 * (x - y) ** 2
            transition = min(1.0, max(0.0, (position - center + 0.16) / 0.32))
            fade = transition * transition * (3.0 - 2.0 * transition)
            shadow = dark_tone + 10 * (x + y) / 2
            tones.append(round(shadow + (255 - shadow) * fade))
    mask = Image.frombytes("L", (width, height), bytes(tones))
    return mask.resize(size, Image.Resampling.BICUBIC)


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
        _, date, money, statement = case
        profile = PROFILES[index % len(PROFILES)]
        group, _, _, _, _, dpi, quality, blur = profile
        filename = f"{index + 1:02d}.pdf"
        paper = rasterize(shadow_form(case, index), dpi)
        mask = illumination(paper.size, profile, index // len(PROFILES))
        shaded = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        write_scan(shaded, args.output / filename, SHADOW_PAGE, quality)
        gold.append(label(filename, money, date, statement, group))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
