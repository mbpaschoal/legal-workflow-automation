"""Gera a segunda reserva independente de 36 digitalizações sintéticas v9.8."""

from argparse import ArgumentParser
from itertools import zip_longest
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

from holdout98 import (
    A4, SCAN_DPI, SHADOW_PAGE, illumination, label, rasterize, receipt, shadow_form,
    smear_period, write_gold, write_scan,
)


# Novas datas, quantias e orações fixadas antes de qualquer OCR deste lote.
SEPARATORS = (
    ("Transporte de painéis", "29/02/2012", "35.807,16", "A equipe conferiu os painéis."),
    ("Reparo de bebedouros", "18/01/2013", "4.063,93", "A inspeção não liberou o equipamento."),
    ("Taxa de içamento", "26/03/2014", "26.514,07", "A produção registrou o içamento."),
    ("Serviço de reciclagem", "15/04/2015", "7.890,34", "A triagem não concluiu o serviço."),
    ("Aquisição de escaninhos", "21/05/2012", "56.912,41", "A escola recebeu os escaninhos."),
    ("Entrega de cortadores", "30/06/2013", "3.117,80", "O estoque não recebeu os cortadores."),
    ("Realocação de arquibancadas", "04/07/2014", "82.007,59", "A inspeção autorizou a realocação."),
    ("Apoio de triagem", "25/08/2015", "9.276,08", "O setor não assinou a ficha."),
    ("Ajuste de cabeamento", "03/09/2012", "127.460,23", "A equipe aprovou o cabeamento."),
    ("Envio de capas protetoras", "31/10/2013", "2.498,15", "A portaria não localizou as capas."),
    ("Revisão de coifas", "07/11/2014", "14.803,64", "A oficina documentou a revisão."),
    ("Movimentação de estandes", "23/12/2015", "6.076,91", "A produção não liberou os estandes."),
)

SHADOWS = (
    ("Aquisição de filtros", "08/01/2014", "847,20", "A supervisão aprovou os filtros."),
    ("Empréstimo de caixas", "28/02/2015", "29.817,04", "O galpão não devolveu as caixas."),
    ("Reparo de forro", "09/03/2012", "3.016,76", "A construtora concluiu o reparo."),
    ("Limpeza de calhas", "22/04/2013", "62.318,10", "A unidade não registrou a limpeza."),
    ("Separação de lacres", "14/05/2014", "8.694,25", "O depósito separou os lacres."),
    ("Locação de paleteiras", "05/06/2015", "21.009,63", "A locadora não confirmou a retirada."),
    ("Substituição de divisores", "30/07/2012", "103.756,81", "A manutenção conferiu a instalação."),
    ("Estocagem de suportes", "31/08/2013", "1.982,06", "A expedição não recebeu os suportes."),
    ("Liberação de andaimes", "19/09/2014", "10.432,57", "A vistoria aprovou a liberação."),
    ("Ressarcimento de cópias", "02/10/2015", "74.081,92", "A biblioteca não aceitou o recibo."),
    ("Reparo de ventiloconvector", "26/11/2012", "5.706,31", "O técnico concluiu a revisão."),
    ("Acondicionamento de pastas", "16/12/2013", "972,05", "O arquivo não liberou as pastas."),
    ("Serviço de demarcação", "11/01/2015", "48.976,52", "A coordenação conferiu a demarcação."),
    ("Ajuste de dobradiças", "12/02/2013", "7.405,18", "A oficina não concluiu o ajuste."),
    ("Instalação de venezianas", "31/03/2013", "33.109,86", "A contratante aprovou a instalação."),
    ("Retirada de divisores", "30/04/2014", "57.620,09", "O fiscal não aceitou a retirada."),
)

INVALID = (
    ("Diária de gerador", "25/05/2015", "8,740,61", "A oficina apresentou a ficha."),
    ("Encargo de lavagem", "08/06/2012", "53,706,24", "A unidade não reconheceu o encargo."),
    ("Acerto de tinturaria", "16/07/2013", "2,801,47", "A produção recebeu a ordem."),
    ("Complemento de laminação", "06/08/2014", "92,347,08", "A recepção não conferiu o termo."),
)

CONTROLS = (
    ("Cadastro de bandejas", "15/09/2013", None, "O almoxarife registrou a bandeja."),
    ("Inventário de bandejas", "20/10/2014", None, "O almoxarife não registrou a bandeja."),
    ("Relato de vistoria", "18/11/2015", None, "A supervisora assinou a vistoria."),
    ("Acompanhamento de vistoria", "06/12/2012", None, "A supervisora não assinou a vistoria."),
)

# Reaplicação local da iluminação da v9.6 com direção, transição e intensidade
# distintas da primeira reserva. O desfoque reduz a nitidez dos traços finos.
PROFILES = (
    ("sombra-esquerda", 1.00, -0.23, 0.69, 62, 117, 67, 0.44),
    ("sombra-superior", -0.24, 0.97, 0.68, 66, 111, 64, 0.50),
    ("sombra-diagonal", 0.54, 0.68, 0.71, 69, 102, 61, 0.56),
    ("sombra-inferior", 0.35, -0.87, 0.73, 78, 98, 58, 0.65),
)


def make_reserve_scan(case, group, index):
    if group == "sombra":
        profile = PROFILES[index % len(PROFILES)]
        name, _, _, _, _, dpi, quality, blur = profile
        paper = rasterize(shadow_form(case, index + 9), dpi)
        angle = (0.45, -0.55, 0.62, -0.40)[index % 4]
        paper = paper.rotate(angle, Image.Resampling.BICUBIC, fillcolor=255)
        mask = illumination(paper.size, profile, index // len(PROFILES) + 1)
        shaded = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        return shaded, SHADOW_PAGE, quality, name

    source, point = receipt(case, index + 2)
    paper = rasterize(source, SCAN_DPI)
    if group == "separador":
        smear_period(paper, point, index + 4)
    angle = (0.68, -0.52, -0.77, 0.48)[index % 4]
    paper = paper.rotate(angle, Image.Resampling.BICUBIC, fillcolor=255)
    if group == "separador":
        paper = paper.filter(ImageFilter.GaussianBlur((0.32, 0.37, 0.43)[index % 3]))
    return paper, A4, 66 + index % 3 * 3, group


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")

    gold = []
    groups = ("sombra", "separador", "controle", "invalid")
    for index, batch in enumerate(zip_longest(SHADOWS, SEPARATORS, CONTROLS, INVALID)):
        for group, case in zip(groups, batch, strict=True):
            if case is None:
                continue
            _, date, printed, statement = case
            filename = f"{len(gold) + 1:02d}.pdf"
            paper, page_size, quality, group_label = make_reserve_scan(case, group, index)
            write_scan(paper, args.output / filename, page_size, quality)
            money = None if group == "invalid" else printed
            gold.append(dict(label(filename, money, date, statement, group_label), statement=statement))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
