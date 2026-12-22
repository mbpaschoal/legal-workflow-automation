"""Generate the public exercise from original, fictitious text. The last page has no text layer."""
from io import BytesIO
from pathlib import Path

import pypdfium2 as pdf
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

SIZE = (480, 315)
target = Path(__file__).resolve().parents[2]/"ui/public/conferencia-demo.pdf"


def draw(c, heading, lines, page):
    c.setFillColorRGB(.09, .13, .24)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(30, 284, "LEGALFLOW    /    EXEMPLO FICTÍCIO")
    c.drawRightString(450, 284, f"{page}  /  3")
    for i, color in enumerate(["#eb215c", "#fc7115", "#ffbb05", "#03a366", "#1665dc", "#8037cd"]):
        c.setFillColor(color)
        c.rect(30 + 14*i, 264, 14, 3, stroke=0, fill=1)
    c.setFillColorRGB(.09, .13, .24)
    c.setFont("Helvetica-Bold", 22)
    c.drawString(30, 215, heading)
    c.setFont("Helvetica", 13)
    for n, line in enumerate(lines):
        assert c.stringWidth(line, "Helvetica", 13) < 420
        c.drawString(30, 168 - n*31, line)
    c.showPage()


def generate():
    c = Canvas(str(target), pagesize=SIZE, invariant=1)
    c.setTitle("LegalFlow AI - Caso de conferência")
    draw(c, "CONTESTAÇÃO", ["O autor requer tutela de urgência, mas a ré pede sua revogação.",
                             "Valor da causa: R$ 7.618,05."], 1)
    draw(c, "Pedido da defesa", ["A defesa requer medida cautelar em nome próprio.",
                                "A cópia do recibo está no anexo."], 2)
    source = BytesIO()
    tmp = Canvas(source, pagesize=SIZE, invariant=1)
    draw(tmp, "Recibo em conferência", ["Data 31/02/2026", "Valor R$ 7,618,05",
                                       "Dados fictícios com erros intencionais."], 3)
    tmp.save()
    with pdf.PdfDocument(source.getvalue()) as document:
        image = document[0].render(scale=3).to_pil().convert("RGB")
    c.drawImage(ImageReader(image), 0, 0, *SIZE)
    c.showPage()
    c.save()
    with pdf.PdfDocument(target) as document:
        assert len(document)==3 and not document[2].get_textpage().get_text_range()


if __name__ == "__main__":
    generate()
