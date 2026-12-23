"""Generate only synthetic documents in a new directory outside the served site."""
from io import BytesIO
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw
import pypdfium2 as pdfium
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

SIZE = (540, 370)



def write_lines(pdf, lines):
    pdf.setFont("Helvetica", 13)
    for index, line in enumerate(lines):
        assert pdf.stringWidth(line, "Helvetica", 13) < SIZE[0] - 52
        pdf.drawString(26, 320 - 41 * index, line)


def raster(lines, degraded):
    buf = BytesIO()
    page = Canvas(buf, pagesize=SIZE, invariant=1)
    write_lines(page, lines)
    page.showPage()
    page.save()
    with pdfium.PdfDocument(buf.getvalue()) as src:
        image = src[0].render(scale=1.35 if degraded else 3).to_pil().convert("RGB")
    if degraded:
        # Rotated low-resolution photocopy, with shadow and stamp on the margin.
        image = image.rotate(2.1, Image.Resampling.BICUBIC, fillcolor="white")
        draw = ImageDraw.Draw(image, "RGBA")
        for x in range(144):
            draw.line((x, 0, x, image.height), fill=(0, 0, 0, 144-x))
        draw.ellipse((552, 328, 677, 425), outline=(154, 19, 41, 170), width=7)
    return ImageReader(image)


def generate(folder, suite):
    cases = json.loads(Path(__file__).with_name(suite+".json").read_text())
    folder.mkdir(mode=0o700)
    manifest = {}
    for i, case in enumerate(cases):
        n = case["pages"]
        opening = "A autora " + case["opening"] + "."
        closing = [
            "A parte autora " + ("não " if case["negative"] else "") + "reconhece o débito.",
            "Data do lançamento: " + case["date"],
            "A autora " + case["request"] + ".",
            "Valor da causa: R$ " + case["money"],
        ]
        for mode in ("native", "scan", "skew", "footer"):
            filename = f"{i}-{mode}.pdf"
            pdf = Canvas(str(folder / filename), pagesize=SIZE, invariant=1)
            for p in range(1, n):
                write_lines(pdf, [opening if p == 1 else "Anexo sintético para conferência.", f"Página {p} de {n}"])
                pdf.showPage()
            lines = ([opening] if n == 1 else []) + closing
            if mode == "native":
                write_lines(pdf, lines)
            else:
                pdf.drawImage(raster(lines, mode == "skew"), 0, 0, *SIZE)
            if mode == "footer":
                footer = f"Página {n} de {n}"
                pdf.drawString(200, 12, footer)
                lines.append(footer)
            pdf.showPage()
            pdf.save()
            manifest[filename] = " ".join(lines)
    blank = Canvas(str(folder / "blank.pdf"), pagesize=SIZE, invariant=1)
    blank.showPage()
    blank.save()
    (folder / "expected.json").write_text(json.dumps(manifest, ensure_ascii=False))


if __name__ == "__main__":
    suite = sys.argv[2]
    assert suite in ("gold", "holdout", "reserve")
    generate(Path(sys.argv[1]), suite)
