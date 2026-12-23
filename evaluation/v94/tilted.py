"""Gere 24 páginas inclinadas com gabarito fixo de campos bancários fictícios."""

from argparse import ArgumentParser
from io import BytesIO
import json
from pathlib import Path

from blind import A4, INK, HexColor, canvas, scanned_pdf


# Cada grupo contém cinco quantias e um controle com protocolo sem quantia.
CASES = (
    ("Caução devolvida", "13/01/2026", "4.761,03", "A conta recebeu a devolução.", False),
    ("Bloqueio de saldo", "22/04/2025", "15.208,70", "O cliente não recebeu aviso do bloqueio.", True),
    ("Encargo de antecipação", "02/08/2024", "8.394,56", "A agência detalhou o encargo contratado.", False),
    ("Adiantamento em conta", "17/03/2026", "2.617,09", "A titular não solicitou o adiantamento.", True),
    ("Repasse de cobrança", "28/10/2025", "31.486,22", "O repasse consta da confirmação bancária.", False),
    ("Busca de assinatura", "06/12/2024", None, "A equipe localizou a ficha de assinatura.", False),
    ("Reversão de débito", "14/05/2026", "5.931,48", "O extrato não mostra a reversão.", True),
    ("Parcelamento em atraso", "21/09/2024", "18.063,91", "A cobrança seguiu a data do acordo.", False),
    ("Tarifa de custódia", "07/02/2025", "1.904,65", "O cliente não reconheceu a tarifa.", True),
    ("Liberação de garantia", "27/06/2026", "62.701,30", "A garantia retornou à conta vinculada.", False),
    ("Compensação interna", "16/07/2024", "7.052,84", "A compensação não entrou no extrato.", True),
    ("Extrato solicitado", "18/11/2025", None, "A central não encaminhou o extrato.", True),
    ("Parcela de financiamento", "23/03/2024", "12.840,07", "A titular pagou a parcela na agência.", False),
    ("Aporte em conta vinculada", "30/08/2025", "106.503,40", "O banco não confirmou a entrada do aporte.", True),
    ("Restituição de tarifa", "05/10/2026", "3.229,35", "A cooperativa registrou a devolução.", False),
    ("Repasse de benefício", "09/01/2025", "6.875,02", "A beneficiária não recebeu o repasse.", True),
    ("Recebimento em lote", "19/06/2024", "25.009,68", "O processamento terminou no mesmo dia.", False),
    ("Alteração de endereço", "04/12/2026", None, "A agência conferiu o endereço cadastrado.", False),
    ("Provisão de saldo", "11/02/2024", "9.706,13", "O titular não autorizou a provisão.", True),
    ("Quitação de fatura", "08/09/2026", "44.031,50", "A central reconheceu o pagamento.", False),
    ("Recebimento de garantia", "26/04/2024", "210.754,06", "A agência não entregou o comprovante.", True),
    ("Recolhimento em atraso", "12/07/2026", "11.208,57", "O sistema registrou o recolhimento.", False),
    ("Ajuste de crédito", "24/11/2024", "1.130,08", "O correntista não confirmou o ajuste.", True),
    ("Verificação de cadastro", "20/01/2025", None, "O banco não concluiu a validação.", True),
)

# Nome do grupo, DPI, magnitude da inclinação, sombra e qualidade JPEG.
PROFILES = (
    ("inclinacao-1", 120, 1.3, 35, 85),
    ("inclinacao-2", 112, 2.1, 44, 75),
    ("inclinacao-3", 102, 3.0, 54, 65),
    ("inclinacao-4", 94, 3.9, 63, 55),
)


def layout(case, index):
    subject, date, money, sentence, _ = case
    width, height = A4
    left, right = 75 + 10 * (index % 3), width - 74
    top = height - 130 - 35 * (index % 4)
    size = 12 + index % 3
    source = BytesIO()
    pdf = canvas.Canvas(source, pagesize=A4, invariant=True)
    pdf.setFillColor(INK)
    pdf.setFont("Courier-Bold", 14)
    pdf.drawString(left, top, subject)
    pdf.setFont("Courier", size)
    entries = (
        f"Data do lançamento: {date}",
        f"Valor: R$ {money}" if money is not None else f"Protocolo: {910421 + 137 * index}",
        sentence,
    )
    for row, entry in enumerate(entries, start=1):
        y = top - 24 - 24 * row
        pdf.drawString(left + 10, y, entry)
        if index % 2 == 0:
            pdf.setStrokeColor(HexColor("#b3bcc4"))
            pdf.line(left, y - 8, right, y - 8)

    pdf.saveState()
    pdf.translate(right - 58, top - 154)
    pdf.rotate(-7 if index % 2 == 0 else 9)
    stamp_ink = HexColor("#81505e")
    pdf.setFillColor(stamp_ink)
    pdf.setStrokeColor(stamp_ink)
    pdf.roundRect(-52, -12, 104, 24, 3)
    pdf.setFont("Courier-Bold", 12)
    pdf.drawCentredString(0, -4, "ARQUIVADO")
    pdf.restoreState()
    pdf.setFont("Courier", 12)
    pdf.drawString(left, 67, "Exemplo bancário sintético")
    pdf.showPage()
    pdf.save()
    return source.getvalue()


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
        _, date, money, _, negative = case
        profile = PROFILES[index // 6]
        filename = f"{index + 1:02}.pdf"
        scanned_pdf(layout(case, index), args.output / filename, profile, index)
        gold.append(dict(file=filename, money=money, date=date, negative=negative, group=profile[0]))
    (args.output / "gold.json").write_text(json.dumps(gold, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
