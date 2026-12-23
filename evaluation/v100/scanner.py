"""Make a synthetic two-page control with a scanner footer on both pages."""
from io import BytesIO
from pathlib import Path
import sys

from PIL import Image, ImageDraw
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

out = Path(sys.argv[1])
image = Image.new("RGB", (1200, 1600), "white")
draw = ImageDraw.Draw(image)
for y, line in enumerate(["DOCUMENTO DE TESTE", "Valor de R$ 22.000,00", "Conferir em 02/03/2025"]):
    draw.text((100, 300 + 110*y), line, fill="black", font_size=54)
stream = BytesIO()
image.save(stream, "PNG")
pdf = Canvas(str(out), pagesize=(600, 800), invariant=True)
for page in [1, 2]:
    pdf.drawImage(ImageReader(stream), 0, 0, 600, 800)
    if page == 2:
        pdf.drawString(50, 650, "Texto nativo de controle")
    pdf.drawString(180, 30, "Scanned by CamScanner")
    pdf.showPage()
pdf.save()
