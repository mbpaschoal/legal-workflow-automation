"""Render an independent, paired OCR evaluation corpus outside the repository."""

import hashlib
import io
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import pypdfium2 as pdf
from PIL import Image, ImageChops, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parent
SIZE = (420, 264)
MODES = ("clean", "low", "shadow", "skew", "stamp", "mixed")


@dataclass(frozen=True)
class Layout:
    font: str
    title_font: str
    left: int
    baselines: tuple[int, int, int, int]


LAYOUTS = (
    Layout("Times-Roman", "Times-Bold", 34, (210, 161, 111, 65)),
    Layout("Courier", "Courier-Bold", 50, (219, 171, 129, 83)),
    Layout("Helvetica", "Helvetica-Bold", 64, (200, 153, 106, 61)),
)
INKS = (
    (.06, .25, .56),
    (.62, .12, .31),
    (.07, .43, .26),
)


def draw_stamp(canvas, layout, profile):
    # Overlap the statement, date or amount, or place the stamp beside a field.
    position = profile % 4
    line = min(position + 1, 3)
    center = layout.left + (86, 69, 100, 260)[position]
    canvas.saveState()
    canvas.translate(center, layout.baselines[line] + 5)
    canvas.rotate((-8, 6, -5, 8)[profile % 4])
    canvas.setStrokeColorRGB(*INKS[profile % len(INKS)])
    canvas.setFillColorRGB(*INKS[profile % len(INKS)])
    canvas.setLineWidth(1.35)
    canvas.roundRect(-43, -10, 86, 20, 3)
    canvas.setFont("Helvetica-Bold", 11)
    canvas.drawCentredString(0, -4, "PROTOCOLADO")
    canvas.restoreState()


def raster(row, mode):
    # The three polarity controls share the layout and defects of their pairs.
    profile = (int(row["id"]) - 1) % 9
    layout = LAYOUTS[profile % len(LAYOUTS)]
    raw = io.BytesIO()
    canvas = Canvas(raw, pagesize=SIZE, invariant=1)
    canvas.setFont(layout.title_font, 17)
    canvas.drawString(layout.left, layout.baselines[0], row["title"])
    canvas.setFont(layout.font, 13)
    fields = (row["phrase"], f"Data {row['date']}", f"Valor {row['amount']}")
    for baseline, field in zip(layout.baselines[1:], fields, strict=True):
        if layout.left + canvas.stringWidth(field, layout.font, 13) > SIZE[0] - 30:
            raise ValueError(f"Line exceeds printable area in document {row['id']}")
        canvas.drawString(layout.left, baseline, field)
    if mode in ("stamp", "mixed"):
        draw_stamp(canvas, layout, profile)
    canvas.save()

    with pdf.PdfDocument(raw.getvalue()) as document:
        image = document[0].render(scale=3).to_pil().convert("RGB")
    if mode in ("shadow", "mixed"):
        mask = Image.new("L", image.size, 255)
        start = (250, 430, 580)[profile % 3]
        mask.paste(104, (start, 0, start + 250, image.height))
        mask.paste(57, (start + 55, 0, start + 109, image.height))
        angle = (-21, 15, -14)[profile % 3]
        mask = mask.filter(ImageFilter.GaussianBlur(18)).rotate(angle, fillcolor=255)
        image = ImageChops.multiply(image, mask.convert("RGB"))
    if mode in ("skew", "mixed"):
        angle = (-8, 5, -5, 8)[profile % 4]
        image = image.rotate(angle, Image.Resampling.BICUBIC, fillcolor="white")
    if mode in ("low", "mixed"):
        if profile % 2 == 0:
            dimensions, blur = SIZE, .52
        else:
            dimensions, blur = (350, 220), .78
        image = image.resize(dimensions, Image.Resampling.LANCZOS)
        image = image.filter(ImageFilter.GaussianBlur(blur))
    return image


def generate(out):
    gold = (ROOT / "gold.json").read_bytes()
    rows = json.loads(gold)
    expected_ids = [f"{index:02}" for index in range(1, 13)]
    if [row["id"] for row in rows] != expected_ids or sum(row["negative"] for row in rows) != 9:
        raise ValueError("Expected 12 ordered fixtures with nine negative statements")
    out.mkdir(exist_ok=False)
    hashes = {}
    for row in rows:
        for mode in MODES:
            target = out / f"{row['id']}-{mode}.pdf"
            canvas = Canvas(str(target), pagesize=SIZE, invariant=1)
            canvas.drawImage(ImageReader(raster(row, mode)), 0, 0, *SIZE)
            canvas.save()
            with pdf.PdfDocument(target) as document:
                if len(document) != 1 or document[0].get_textpage().get_text_range():
                    raise RuntimeError(f"Invalid raster-only fixture: {target.name}")
            hashes[target.name] = hashlib.sha256(target.read_bytes()).hexdigest()

    if len(set(hashes.values())) != len(rows) * len(MODES):
        raise RuntimeError("Expected one unique PDF per document and condition")
    manifest = {"gold": hashlib.sha256(gold).hexdigest(), "files": hashes}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
