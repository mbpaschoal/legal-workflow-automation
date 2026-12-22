"""Build paired, image-only synthetic legal exhibits outside the repo."""
import hashlib
import io
import json
import sys
from pathlib import Path

import pypdfium2 as pdf
from PIL import Image, ImageChops, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parent
SIZE = (420, 264)
MODES = ("clean", "low", "shadow", "skew", "stamp", "mixed")


def page(row, mode):
    number = int(row["id"])
    raw = io.BytesIO()
    c = Canvas(raw, pagesize=SIZE, invariant=1)
    c.setFont("Helvetica-Bold", 16)
    c.drawString(42, 211, row["title"])
    c.setFont("Helvetica", 13)
    for y, line in [(161, row["phrase"]), (119, "Data " + row["date"]),
                    (77, "Valor " + row["amount"])]:
        assert c.stringWidth(line, "Helvetica", 13) <= 334
        c.drawString(42, y, line)
    if mode in ("stamp", "mixed"):
        c.saveState()
        c.translate([107, 114, 118, 329][(number-1) % 4], [165, 123, 81, 85][(number-1) % 4])
        c.rotate(-13)
        c.setStrokeColorRGB(.62, .08, .12)
        c.setFillColorRGB(.62, .08, .12)
        c.setLineWidth(2)
        c.rect(-54, -12, 108, 24)
        c.setFont("Helvetica-Bold", 14)
        c.drawCentredString(0, -5, "RECEBIDO")
        c.restoreState()
    c.showPage()
    c.save()
    with pdf.PdfDocument(raw.getvalue()) as doc:
        im = doc[0].render(scale=3).to_pil().convert("RGB")
    if mode in ("shadow", "mixed"):
        # Diagonal band with a soft edge and a darker crease.
        mask = Image.new("L", im.size, 255)
        mask.paste(83, (330, 0, 550, im.height))
        mask.paste(36, (421, 0, 460, im.height))
        mask = mask.filter(ImageFilter.GaussianBlur(14)).rotate(17, fillcolor=255)
        im = ImageChops.multiply(im, mask.convert("RGB"))
    if mode in ("skew", "mixed"):
        degrees = (-7, 4, -4, 7)[(number-1) % 4]
        im = im.rotate(degrees, Image.Resampling.BICUBIC, fillcolor="white")
    if mode in ("low", "mixed"):
        im = im.resize(SIZE, Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.65))
    return im


def generate(out):
    out.mkdir(exist_ok=False)
    gold = (ROOT / "gold.json").read_bytes()
    rows = json.loads(gold)
    assert [r["id"] for r in rows] == [f"{i:02}" for i in range(1, 13)]
    files = {}
    for row in rows:
        for mode in MODES:
            target = out / f"{row['id']}-{mode}.pdf"
            c = Canvas(str(target), pagesize=SIZE, invariant=1)
            c.drawImage(ImageReader(page(row, mode)), 0, 0, *SIZE)
            c.showPage()
            c.save()
            with pdf.PdfDocument(target) as doc:
                assert len(doc) == 1 and not doc[0].get_textpage().get_text_range()
            files[target.name] = hashlib.sha256(target.read_bytes()).hexdigest()
    assert len(set(files.values())) == len(files)
    manifest = dict(gold=hashlib.sha256(gold).hexdigest(), files=files)
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2)+"\n")


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
