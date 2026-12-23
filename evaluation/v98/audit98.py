"""Gera a reserva cega de 36 digitalizações para a auditoria final v9.8."""

from argparse import ArgumentParser
from itertools import zip_longest
from pathlib import Path

from reserve98 import label, make_reserve_scan, write_gold, write_scan


# Gabarito fixado antes da auditoria. Reutilizamos os danos do segundo lote
# e intercalamos os casos de modo que os controles ocorram ao longo da amostra.
SEPARATORS = (
    ("Reparo de serpentina", "29/02/2004", "49.302,74", "A oficina testou a serpentina."),
    ("Organização de almoxarifado", "16/01/2005", "3.108,28", "A equipe não concluiu o inventário."),
    ("Entrega de cortinas", "24/03/2006", "29.205,60", "A recepção conferiu as cortinas."),
    ("Aplicação de verniz", "30/04/2007", "6.713,02", "O marceneiro não aplicou o verniz."),
    ("Levantamento topográfico", "07/05/2004", "67.640,91", "O setor aprovou o levantamento."),
    ("Fornecimento de rebites", "20/06/2005", "2.195,06", "A contratante não recebeu os rebites."),
    ("Remessa de cabides", "12/07/2006", "78.032,50", "A filial recebeu os cabides."),
    ("Troca de mangueiras", "31/08/2007", "8.491,63", "A manutenção não autorizou a troca."),
    ("Apoio de inventário", "27/09/2004", "121.904,08", "O depósito encerrou o inventário."),
    ("Limpeza de grelhas", "03/10/2005", "4.071,97", "A vistoria não aprovou a limpeza."),
    ("Manuseio de volumes", "09/11/2006", "19.066,35", "A expedição conferiu os volumes."),
    ("Instalação de terminais", "31/12/2007", "5.216,09", "A contratante não aceitou os terminais."),
)

SHADOWS = (
    ("Aluguel de triturador", "30/01/2007", "685,01", "A locadora confirmou a retirada."),
    ("Emissão de fichas", "28/02/2005", "37.201,54", "A secretaria não imprimiu as fichas."),
    ("Conservação de tela", "03/03/2004", "4.359,70", "O ateliê restaurou a tela."),
    ("Montagem de dutos", "21/04/2006", "52.148,09", "A equipe não entregou a montagem."),
    ("Recuperação de rodapés", "19/05/2007", "7.586,43", "A empresa recuperou os rodapés."),
    ("Inspeção de telhas", "30/06/2004", "24.709,30", "A vistoria não liberou o galpão."),
    ("Aquisição de bandejas", "29/07/2005", "119.056,27", "A escola assinou o recebimento."),
    ("Limpeza de gradis", "07/08/2006", "1.307,95", "A administração não autorizou a limpeza."),
    ("Acerto de furgão", "30/09/2007", "15.003,84", "O motorista entregou o recibo."),
    ("Separação de polias", "25/10/2004", "68.820,41", "O estoque não separou as polias."),
    ("Recarga de extintores", "11/11/2005", "9.716,20", "O prestador registrou a recarga."),
    ("Devolução de cavaletes", "08/12/2006", "924,67", "A locadora não encontrou os cavaletes."),
    ("Inspeção de bombas", "06/01/2006", "45.804,13", "A manutenção examinou as bombas."),
    ("Calibração de cronômetros", "23/02/2007", "6.419,00", "A oficina não concluiu a calibração."),
    ("Fornecimento de rótulos", "16/03/2005", "32.503,78", "O depósito recebeu os rótulos."),
    ("Transporte de pórticos", "07/04/2004", "59.016,58", "A unidade não confirmou a entrega."),
)

INVALID = (
    ("Despesa de polimento", "14/05/2006", "6,129,75", "A unidade enviou a ordem de serviço."),
    ("Adicional de moagem", "21/06/2007", "51,073,48", "A fábrica não confirmou o adicional."),
    ("Taxa de captação", "08/07/2004", "3,713,04", "O conselho arquivou o recibo."),
    ("Retenção de reparo", "23/08/2005", "95,409,11", "A oficina não reconheceu a retenção."),
)

CONTROLS = (
    ("Consulta à ficha de turno", "11/09/2005", None, "A supervisão não revisou a escala."),
    ("Registro de escala", "30/10/2006", None, "A supervisão revisou a escala."),
    ("Liberação do estoque", "22/11/2007", None, "O encarregado não abriu o depósito."),
    ("Abertura do depósito", "26/12/2004", None, "O encarregado abriu o depósito."),
)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")

    gold = []
    groups = ("invalid", "separador", "controle", "sombra")
    cases = (
        INVALID[2:] + (None,) * 9 + INVALID[:2],
        SEPARATORS[5:] + SEPARATORS[:5],
        (None,) * 4 + CONTROLS[2:] + (None,) * 8 + CONTROLS[:2],
        SHADOWS[6:] + SHADOWS[:6],
    )
    used = dict.fromkeys(groups, 0)
    for batch_index, batch in enumerate(zip_longest(*cases)):
        order = tuple(zip(groups, batch, strict=True))
        offset = batch_index % len(order)
        for group, case in order[offset:] + order[:offset]:
            if case is None:
                continue
            _, date, printed, statement = case
            filename = f"{len(gold) + 1:02d}.pdf"
            paper, page_size, quality, group_label = make_reserve_scan(case, group, used[group])
            used[group] += 1
            write_scan(paper, args.output / filename, page_size, quality)
            money = None if group == "invalid" else printed
            gold.append(dict(label(filename, money, date, statement, group_label), statement=statement))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
