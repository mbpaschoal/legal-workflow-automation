"""Gera os quatro exemplos públicos com a versão de ReportLab da avaliação.

Execute ``python evaluation/v9/samples.py`` com ReportLab 4.4.10.

Os textos são originais. A sequência das peças usa como referência os arts. 319,
335, 350 e 1.010 do CPC. O rótulo comum reproduz o conceito de tags do
Paperless-ngx. Títulos, seções, linhas e páginas têm ordem de leitura explícita,
em linha com o modelo documental do Docling. A geração usa só o ReportLab.

CPC: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13105compilada.htm
Paperless-ngx: https://docs.paperless-ngx.com/usage/
Docling: https://docling-project.github.io/docling/concepts/docling_document/
"""

from pathlib import Path

from reportlab.pdfgen.canvas import Canvas


OUT = Path(__file__).resolve().parents[2] / "ui" / "public"
CASE = "Processo fictício LF-DEMO-01"
NOTICE = "LEGALFLOW AI / DOCUMENTO SINTÉTICO"
PAGE_SIZE = (595, 842)
MARGIN = 48
COLORS = ("#eb215c", "#fc7115", "#ffbb05", "#03a366", "#1665dc", "#8037cd")

SAMPLES = {
    "inicial": (
        "PETIÇÃO INICIAL",
        (
            (
                "Dos fatos",
                (
                    "Ao juízo cível da comarca fictícia.",
                    "A parte autora é titular de benefício previdenciário.",
                    "O réu é o banco apontado no extrato de consignações.",
                    "A autora não reconhece a contratação do empréstimo consignado.",
                    "O extrato registra 17 descontos de R$ 500,00 no benefício.",
                    "Os descontos reduziram os recursos para despesas essenciais.",
                    "O banco manteve os descontos após a reclamação administrativa.",
                ),
            ),
            (
                "Dos pedidos",
                (
                    "A autora requer tutela de urgência para suspender os descontos.",
                    "A autora pede a declaração de inexistência do contrato consignado.",
                    "A autora pede a restituição de R$ 8.500,00 por danos materiais.",
                    "A autora pede indenização de R$ 15.000,00 por danos morais.",
                    "A autora indica o extrato de consignações como prova.",
                    "A autora pede a exibição do registro de aceite eletrônico.",
                    "A autora manifesta interesse em audiência de conciliação.",
                    "Valor da causa: R$ 23.500,00.",
                ),
            ),
        ),
    ),
    "defesa": (
        "CONTESTAÇÃO",
        (
            (
                "Mérito",
                (
                    "Ao juízo cível da comarca fictícia.",
                    "O réu apresenta sua defesa após audiência sem acordo.",
                    "A defesa impugna a alegação de inexistência do contrato consignado.",
                    "O réu sustenta que a contratação ocorreu no aplicativo do banco.",
                    "O réu apresenta uma via eletrônica do contrato.",
                    "O réu apresenta um registro interno de liberação do crédito.",
                    "A defesa impugna o pedido de tutela de urgência.",
                ),
            ),
            (
                "Dos pedidos",
                (
                    "O réu pede o indeferimento da suspensão dos descontos.",
                    "O réu pede o reconhecimento da validade do contrato consignado.",
                    "O réu pede a rejeição da restituição por danos materiais.",
                    "O réu pede a rejeição da indenização por danos morais.",
                    "O réu pede a produção de prova documental complementar.",
                ),
            ),
        ),
    ),
    "sentenca": (
        "SENTENÇA",
        (
            (
                "Relatório",
                (
                    "A autora questiona os descontos de empréstimo consignado.",
                    "O juízo deferiu a tutela de urgência para suspender os descontos.",
                    "A audiência de conciliação terminou sem acordo.",
                    "O réu alegou que houve contratação eletrônica.",
                    "A autora impugnou a autenticidade do contrato em réplica.",
                    "O banco foi intimado a apresentar o registro de aceite.",
                    "O banco deixou de apresentar o registro de aceite.",
                ),
            ),
            (
                "Fundamentação e dispositivo",
                (
                    "A via eletrônica apresentada não comprova o aceite da autora.",
                    "O extrato confirma R$ 8.500,00 em descontos no benefício.",
                    "Os descontos repetidos comprometeram despesas essenciais.",
                    "Julgo parcialmente procedentes os pedidos.",
                    "Declaro inexistente o contrato consignado.",
                    "Condeno o réu a restituir R$ 8.500,00 por danos materiais.",
                    "Condeno o réu a pagar R$ 5.000,00 por danos morais.",
                    "Confirmo a tutela de urgência que suspendeu os descontos.",
                ),
            ),
        ),
    ),
    "apelacao": (
        "APELAÇÃO",
        (
            (
                "Interposição",
                (
                    "Ao juízo cível da comarca fictícia.",
                    "Apelante: banco réu.",
                    "Apelada: parte autora.",
                    "O réu recorre da sentença de parcial procedência.",
                    "A sentença declarou a inexistência do contrato consignado.",
                    "O réu pede a intimação da apelada para apresentar contrarrazões.",
                    "O réu pede a remessa do recurso ao tribunal.",
                ),
            ),
            (
                "Razões e pedidos ao tribunal",
                (
                    "O apelante defende que a via eletrônica comprova a contratação.",
                    "O apelante contesta a condenação material de R$ 8.500,00.",
                    "O apelante contesta a condenação moral de R$ 5.000,00.",
                    "O apelante pede a reforma da sentença.",
                    "O apelante pede o reconhecimento da validade do contrato.",
                    "O apelante pede o afastamento da restituição.",
                    "O apelante pede o afastamento dos danos morais.",
                    "O apelante pede a revogação da suspensão dos descontos.",
                ),
            ),
        ),
    ),
}


def generate(output=OUT):
    for name, (title, pages) in SAMPLES.items():
        pdf = Canvas(str(output / f"{name}-demo.pdf"), pagesize=PAGE_SIZE, invariant=1)
        pdf.setTitle(title)
        pdf.setAuthor("LegalFlow AI")
        pdf.setSubject(CASE)
        right = PAGE_SIZE[0] - MARGIN

        for number, (heading, lines) in enumerate(pages, 1):
            pdf.setFillColor("#faf7ef")
            pdf.rect(0, 0, *PAGE_SIZE, stroke=0, fill=1)
            pdf.setFillColor("#17223d")
            pdf.setFont("Helvetica-Bold", 10)
            pdf.drawString(MARGIN, 782, NOTICE)
            for index, color in enumerate(COLORS):
                pdf.setFillColor(color)
                pdf.rect(MARGIN + 14 * index, 761, 14, 3, stroke=0, fill=1)

            pdf.setFillColor("#17223d")
            pdf.setFont("Helvetica-Bold", 27)
            pdf.drawString(MARGIN, 709, title)
            pdf.setFont("Helvetica", 11)
            pdf.drawString(MARGIN, 683, CASE)
            pdf.setFont("Helvetica-Bold", 15)
            pdf.drawString(MARGIN, 616, heading)

            pdf.setFont("Helvetica", 13)
            for index, line in enumerate(lines):
                if pdf.stringWidth(line, "Helvetica", 13) > right - MARGIN:
                    raise ValueError(f"Linha excede a margem em {title}: {line}")
                pdf.drawString(MARGIN, 578 - index * 27, line)

            pdf.setStrokeColor("#d6cfc2")
            pdf.line(MARGIN, 79, right, 79)
            pdf.setFont("Helvetica", 10)
            pdf.drawRightString(right, 56, f"Página {number} de {len(pages)}")
            pdf.showPage()

        pdf.save()


if __name__ == "__main__":
    generate()
