"""Build synthetic PDFs from source text only. Requires reportlab==4.4.10."""
import json
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "pdfs"


def build(doc):
    path = OUT / (doc["id"] + ".pdf")
    pdf = Canvas(str(path), pagesize=(595, 842), invariant=1, pageCompression=1)
    pdf.setAuthor("LegalFlow AI")
    pdf.setTitle(doc["id"])
    for number, paragraphs in enumerate(doc["pages"], 1):
        if not paragraphs:
            # Blank attachment. No hidden text layer or page numbering.
            pdf.showPage()
            continue
        pdf.setFillColorRGB(.09, .13, .23)
        pdf.setFont("Helvetica-Bold", 11)
        pdf.drawString(48, 778, "LEGALFLOW AI     /     DOCUMENTO SINTÉTICO")
        pdf.drawRightString(547, 778, doc["id"])
        pdf.setLineWidth(1.4)
        pdf.line(48, 764, 547, 764)
        pdf.setFont("Helvetica-Bold", 23)
        pdf.drawString(48, 705, doc["title"])
        pdf.setFont("Times-Roman", 14)
        y = 645
        for paragraph in paragraphs:
            for line in paragraph.splitlines():
                if pdf.stringWidth(line, "Times-Roman", 14) > 499:
                    raise ValueError(line)
                pdf.drawString(48, y, line)
                y -= 21
            y -= 15
        pdf.setFont("Helvetica", 10)
        pdf.drawString(48, 48, "Caso fictício para teste de leitura de documentos.")
        pdf.drawRightString(547, 48, f"Página {number} de {len(doc['pages'])}")
        pdf.showPage()
    pdf.save()


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for document in json.loads((ROOT / "documents.json").read_text(encoding="utf-8")):
        build(document)
