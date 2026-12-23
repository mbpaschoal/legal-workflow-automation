"""Gera uma segunda reserva sintética independente para a avaliação v9.6."""

from argparse import ArgumentParser
from pathlib import Path

from PIL import ImageChops, ImageFilter

from holdout import SHADOW_PAGE, illumination, label, make_scan, rasterize, shadow_form, write_gold, write_scan


# Gabarito fixado antes da leitura. Datas exercitam início e fim de mês,
# incluindo um dia bissexto. Os controles monetários seguem o formato pt-BR.
# https://www.unicode.org/cldr/charts/49/summary/pt.html
# https://ocr-d.de/en/spec/ocrd_eval
SEPARATORS = (
    ("Coparticipação de serviços", "01/08/2021", "58.271,42", "O setor protocolou a via."),
    ("Reparo de esquadria", "29/02/2020", "7.036,54", "A administração não vistoriou o reparo."),
    ("Taxa de entreposto", "31/03/2021", "25.807,09", "A agência conferiu a ordem."),
    ("Repasse de materiais", "17/04/2019", "4.522,71", "A produção não autorizou o repasse."),
    ("Limpeza de reservatório", "08/05/2021", "81.206,03", "A inspeção aprovou o laudo."),
    ("Lote de sinalizadores", "27/06/2020", "1.349,87", "A contratante não recebeu o lote."),
    ("Adiantamento de equipe", "09/07/2019", "6.748,23", "A coordenação registrou a saída."),
    ("Remuneração de vistoria", "31/08/2020", "44.063,98", "O prestador não assinou o recibo."),
    ("Aferição de balança", "11/09/2021", "13.309,45", "O operador validou a pesagem."),
    ("Desconto de bilheteria", "26/10/2020", "9.508,10", "A tesouraria não reconheceu o desconto."),
    ("Reembolso de materiais", "30/11/2019", "18.092,07", "A gerência comprovou o desembolso."),
    ("Mensalidade de depósito", "21/12/2021", "102.425,83", "A administradora não concordou com o reajuste."),
)

SHADOWS = (
    ("Aferição de compressor", "04/01/2021", "708,03", "A equipe certificou a aferição."),
    ("Despacho de mostruário", "25/02/2019", "16.279,31", "O recebimento não entrou no protocolo."),
    ("Arquivo de sinalizações", "08/03/2020", "2.831,50", "O almoxarifado guardou o comprovante."),
    ("Envio de mostruário", "30/04/2021", "67.635,04", "A loja não conciliou a remessa."),
    ("Serviço de encanamento", "05/05/2020", "8.492,16", "O síndico atestou o serviço."),
    ("Instalação de projetor", "19/06/2021", "33.107,48", "O técnico não concluiu a instalação."),
    ("Rateio de insumos", "23/07/2020", "121.883,78", "A associação revisou o rateio."),
    ("Conserto de fechadura", "06/08/2019", "1.694,00", "A recepção não confirmou o atendimento."),
    ("Entrega de prateleiras", "20/09/2020", "11.250,36", "O depósito verificou as peças."),
    ("Aluguel de ferramentas", "12/10/2021", "70.582,08", "O fornecedor não conferiu o retorno."),
    ("Revestimento de balcão", "27/11/2020", "3.073,60", "A oficina concluiu o trabalho."),
    ("Conserto de impressora", "31/12/2019", "572,49", "O cliente não assinou a ficha."),
    ("Mudança de equipamento", "17/01/2020", "41.708,55", "A produção aprovou a mudança."),
    ("Despesa de conservação", "14/02/2021", "5.043,27", "O conselho não aprovou a despesa."),
    ("Revisão de catraca", "22/03/2019", "28.015,96", "A portaria acompanhou a vistoria."),
    ("Pagamento de montagem", "02/04/2020", "53.620,80", "A contratante não validou o relatório."),
)

INVALID = (
    ("Depósito de instalação", "18/05/2019", "4,706,31", "A prestadora localizou a ficha."),
    ("Manutenção de iluminação", "07/06/2020", "53,552,94", "A unidade não recebeu o formulário."),
    ("Retenção por avaria", "31/07/2021", "2,183,60", "A garagem confirmou a vistoria."),
    ("Reserva de carrinho", "13/08/2020", "91,039,08", "A supervisora não assinou o protocolo."),
)

CONTROLS = (
    ("Validação de presença", "30/09/2019", None, "A coordenação arquivou a lista."),
    ("Emissão de credencial", "07/10/2020", None, "A portaria não cadastrou a entrada."),
    ("Apontamento de revisão", "15/11/2021", None, "A equipe recebeu a instrução."),
    ("Checklist de remessa", "28/12/2020", None, "O depósito não encontrou a via."),
)

# Desloca a transição da sombra e ajusta resolução, contraste e desfoque.
# https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html#binarisation
PROFILES = (
    ("sombra-esquerda", 0.91, -0.17, 0.65, 68, 121, 71, 0.36),
    ("sombra-superior", -0.08, 0.93, 0.63, 73, 116, 69, 0.40),
    ("sombra-diagonal", -0.62, 0.55, 0.65, 72, 106, 63, 0.55),
    ("sombra-inferior", 0.24, -0.91, 0.65, 84, 99, 59, 0.57),
)


def make_reserve_scan(case, group, index):
    if group == "sombra":
        profile = PROFILES[index % len(PROFILES)]
        name, _, _, _, _, dpi, quality, blur = profile
        paper = rasterize(shadow_form(case, index + 1), dpi)
        mask = illumination(paper.size, profile, index // len(PROFILES))
        paper = ImageChops.multiply(paper, mask).filter(ImageFilter.GaussianBlur(blur))
        return paper, SHADOW_PAGE, quality, name

    paper, page_size, quality, label_group = make_scan(case, group, index + 2)
    if group == "separador":
        paper = paper.filter(ImageFilter.GaussianBlur((0.20, 0.28, 0.34)[index % 3]))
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
            paper, page_size, quality, label_group = make_reserve_scan(case, group, index)
            write_scan(paper, args.output / filename, page_size, quality)
            money = None if group == "invalid" else printed
            gold.append(label(filename, money, date, statement, label_group))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
