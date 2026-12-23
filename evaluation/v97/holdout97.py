"""Gera a reserva independente v9.7 de digitalizações sintéticas."""

from argparse import ArgumentParser
from pathlib import Path
import sys

from PIL import ImageChops, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v96"))
from holdout import (
    SHADOW_PAGE, illumination, label, make_scan, rasterize, shadow_form, write_gold, write_scan,
)


# Casos fixados antes de observar saídas. A comparação usa data literal, moeda
# pt-BR e polaridade. Duas vírgulas e ausência de cifra esperam moeda nula.
SEPARATORS = (
    ("Complemento de frete", "29/02/2016", "64.812,06", "A expedição conciliou a cobrança."),
    ("Apoio de inventário", "31/01/2017", "2.953,58", "A unidade não conferiu a relação."),
    ("Diária de guindaste", "06/03/2018", "19.077,24", "A locadora reconheceu a diária."),
    ("Cobrança de embalagem", "24/04/2016", "7.628,94", "A loja não aceitou a embalagem."),
    ("Remessa de etiquetas", "09/05/2017", "83.449,05", "O depósito recebeu os volumes."),
    ("Provisão de reparos", "30/06/2018", "1.675,87", "A comissão não confirmou a provisão."),
    ("Acerto de transporte", "03/07/2017", "40.906,71", "A filial confirmou o embarque."),
    ("Retirada de divisórias", "12/08/2016", "5.238,60", "O encarregado não liberou a saída."),
    ("Despesa de marcenaria", "28/09/2018", "24.310,42", "A oficina conferiu as medidas."),
    ("Reserva de auditório", "17/10/2016", "8.694,11", "A produção não confirmou a reserva."),
    ("Revisão de cobertura", "08/11/2017", "11.523,03", "A vistoria inspecionou o galpão."),
    ("Fornecimento de grades", "31/12/2018", "109.681,26", "A cooperativa não aceitou as grades."),
)

SHADOWS = (
    ("Verificação de disjuntor", "01/01/2018", "638,07", "A elétrica registrou a revisão."),
    ("Ressarcimento de pedágio", "28/02/2017", "38.941,62", "O fiscal não liberou o ressarcimento."),
    ("Separação de kits", "13/03/2016", "3.407,86", "A expedição separou os kits."),
    ("Ajuste de luminosidade", "30/04/2018", "57.229,13", "A equipe não corrigiu a iluminação."),
    ("Remanejamento de arquivos", "04/05/2016", "9.605,24", "A secretaria organizou o material."),
    ("Calibração de termômetro", "16/06/2017", "26.972,51", "A oficina não concluiu a calibração."),
    ("Substituição de válvula", "17/07/2018", "112.583,07", "O almoxarifado entregou as peças."),
    ("Entrega de esquadros", "31/08/2017", "1.765,48", "A recepção não localizou o pedido."),
    ("Limpeza de ladrilhos", "02/09/2016", "10.442,39", "A supervisão aprovou a limpeza."),
    ("Aluguel de extensão", "26/10/2018", "72.140,01", "A locadora não confirmou a entrega."),
    ("Reparo de toldo", "19/11/2016", "4.719,56", "A oficina concluiu a substituição."),
    ("Remoção de bancada", "05/12/2017", "894,20", "O zelador não assinou o recibo."),
    ("Manutenção de arquivo", "27/01/2016", "48.066,84", "A administração aprovou o orçamento."),
    ("Montagem de estante", "21/02/2018", "6.282,30", "A contratante não validou a montagem."),
    ("Vistoria de ventiladores", "15/03/2017", "35.084,19", "O técnico acompanhou a vistoria."),
    ("Recondicionamento de banco", "03/04/2016", "59.717,47", "A equipe não aprovou o acabamento."),
)

INVALID = (
    ("Adiantamento de oficina", "31/05/2018", "7,619,32", "A filial recebeu o comprovante."),
    ("Custo de rebocador", "11/06/2016", "52,804,90", "A portaria não rubricou a ficha."),
    ("Parcela de estocagem", "26/07/2017", "3,447,68", "O setor aceitou a parcela."),
    ("Taxa de etiquetagem", "14/08/2018", "93,732,07", "O depósito não reconheceu a cobrança."),
)

CONTROLS = (
    ("Inspeção de carrinhos", "09/09/2017", None, "A manutenção atualizou o cadastro."),
    ("Registro de amostras", "15/10/2016", None, "A unidade não devolveu as amostras."),
    ("Solicitação de suporte", "23/11/2018", None, "A secretaria encaminhou a solicitação."),
    ("Conferência de capacetes", "22/12/2016", None, "A oficina não arquivou o relatório."),
)

# Perfis adaptados da reserva v9.6, deslocados na região da data. Mantemos um
# único raster por página e caixas em posições alternadas no formulário v9.5.
# Métodos e riscos de segmentação, como referência, sem incorporar código:
# https://github.com/tesseract-ocr/tesseract/issues/1339
# https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html#page-segmentation-method
# https://doi.org/10.1016/S0031-3203(99)00055-2
PROFILES = (
    ("sombra-esquerda", 0.94, -0.14, 0.67, 65, 119, 70, 0.38),
    ("sombra-superior", -0.12, 0.96, 0.64, 70, 114, 67, 0.44),
    ("sombra-diagonal", -0.58, 0.60, 0.67, 69, 104, 62, 0.53),
    ("sombra-inferior", 0.28, -0.89, 0.70, 81, 100, 60, 0.58),
)


def make_holdout_scan(case, group, index):
    if group == "sombra":
        profile = PROFILES[index % len(PROFILES)]
        name, _, _, _, _, dpi, quality, blur = profile
        paper = rasterize(shadow_form(case, index + 4), dpi)
        mask = illumination(paper.size, profile, index // len(PROFILES))
        shaded = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        return shaded, SHADOW_PAGE, quality, name

    paper, page_size, quality, label_group = make_scan(case, group, index + 5)
    if group == "separador":
        paper = paper.filter(ImageFilter.GaussianBlur((0.24, 0.30, 0.37)[index % 3]))
        quality -= 3 + index % 4
    return paper, page_size, quality, label_group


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
            gold.append(label(filename, money, date, statement, label_group))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
