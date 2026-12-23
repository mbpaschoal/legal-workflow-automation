"""Gera uma reserva fixa de comprovantes bancários para avaliar separadores no OCR."""

from argparse import ArgumentParser
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from v94 import blind


# Índice da página 10 da v9.4: Courier 14 pt, A4, carimbo,
# sombra lateral e JPEG a 120 dpi. O modelo preserva a origem dos glifos.
REFERENCE_INDEX = 9
PROFILE = blind.PROFILES[REFERENCE_INDEX % len(blind.PROFILES)]

# Assunto, lançamento, data, cifra impressa, conclusão e presença de "não".
# Os controles inválidos trazem duas vírgulas desde a fonte vetorial.
CASES = (
    ("Encerramento de custódia", "Saldo liberado", "03/06/2024", "12.087,40", "O banco registrou a baixa.", False),
    ("Cobertura de margem", "Margem transferida", "19/02/2025", "28.061,07", "O gerente não autorizou o repasse.", True),
    ("Crédito de dividendos", "Provento recebido", "28/04/2023", "3.906,25", "A corretora confirmou o evento.", False),
    ("Habilitação de token", "Registro 672840", "14/09/2026", None, "O titular não ativou o token.", True),
    ("Caução bancária", "Caução depositada", "07/07/2022", "6.504,90", "A agência aceitou a garantia.", False),
    ("Quitação de aval", "Garantia liquidada", "21/11/2024", "107.018,32", "O avalista confirmou a quitação.", False),
    ("Recompra de título", "Preço acertado", "16/05/2025", "36,087,59", "A mesa não reconheceu o preço.", True),
    ("Ajuste de câmbio", "Ajuste pago", "26/08/2023", "8.307,01", "O cliente aceitou a taxa.", False),
    ("Levantamento judicial", "Crédito liberado", "09/12/2025", "61.409,80", "A agência conferiu a ordem.", False),
    ("Bloqueio de caução", "Limite retido", "13/10/2022", "4.227,16", "A central não validou a retenção.", True),
    ("Repasse de previdência", "Repasse creditado", "04/03/2026", "53.004,51", "O fundo recebeu o crédito.", False),
    ("Conversão de cotas", "Cotas resgatadas", "23/01/2023", "17.482,76", "A gestora não aprovou a ordem.", True),
    ("Garantia de emissão", "Garantia devolvida", "18/07/2025", "90.275,03", "A mesa confirmou a devolução.", False),
    ("Desconto de duplicata", "Crédito antecipado", "25/02/2024", "2.718,89", "O banco confirmou a cessão.", False),
    ("Validação biométrica", "Registro 845107", "11/08/2026", None, "A agência validou o cadastro.", False),
    ("Retirada programada", "Saldo retirado", "22/06/2023", "75.310,64", "A cliente não solicitou a retirada.", True),
    ("Resgate de debênture", "Principal resgatado", "06/03/2025", "9.582,27", "O agente confirmou o resgate.", False),
    ("Acerto de gravame", "Taxa registrada", "30/09/2024", "5.031,95", "O titular não aprovou a tarifa.", True),
    ("Provisão de encargos", "Encargo provisionado", "17/04/2026", "42.086,34", "A unidade encerrou a apuração.", False),
    ("Cessão de recebíveis", "Cessão liquidada", "08/01/2024", "150.028,63", "A cedente confirmou o crédito.", False),
    ("Adiantamento ao lojista", "Parcela adiantada", "27/05/2022", "7,601,48", "A loja não reconheceu a parcela.", True),
    ("Liquidação de fiança", "Saldo compensado", "15/10/2025", "33.906,02", "O fiador autorizou o acerto.", False),
    ("Provento de cooperativa", "Sobras rateadas", "29/11/2023", "7.250,78", "A assembleia confirmou o rateio.", False),
    ("Abatimento de contrato", "Desconto formalizado", "05/08/2024", "24.812,06", "A gerência não aprovou o ajuste.", True),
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
    for index, case in enumerate(CASES, start=1):
        _, _, date, printed, _, negative = case
        invalid = printed is not None and printed.count(",") == 2
        filename = f"{index:02}.pdf"
        source = blind.layout(case, REFERENCE_INDEX)
        blind.scanned_pdf(source, args.output / filename, PROFILE, REFERENCE_INDEX)
        gold.append(dict(file=filename, money=None if invalid else printed, date=date,
                         negative=negative, group="invalid" if invalid else PROFILE[0]))
    (args.output / "gold.json").write_text(json.dumps(gold, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
