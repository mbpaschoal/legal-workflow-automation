"""Frozen v13 reserve with literal field transcriptions and original synthetic layouts.

Evaluate whole-field exactness and optionally OCR-D CER on nonblank fields.
O/0, I/1, B/8 and S/5 are distinct. Score false fills separately for blank fields.
Use the same PDFs and regions in isolated Playwright browser contexts.

Method references (no external code, fonts files or assets distributed):
https://ocr-d.de/en/spec/ocrd_eval.html
https://playwright.dev/docs/browser-contexts
"""

from io import BytesIO
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


CASES = {
    "reserve13-a": (
        "O41B809", "0015847", "2O071I5", "S5I19B8", "", "8B10S54",
        "0860012", "4I8050O", "1508820", "1IO08B7",
    ),
    "reserve13-b": (
        "81OB07S", "", "5078401", "B805S1I", "5S047O8", "0038615",
        "I18B63O", "0O15I92", "0065058", "S158BO0",
    ),
}


def inventory_page(index):
    page = Image.new("L", (1040, 1380), 245)
    ink = ImageDraw.Draw(page)
    ink.rectangle((55, 65, 985, 173), fill=230)
    ink.text((80, 85), "FICHA DE GUARDA FICTÍCIA", fill=35, font_size=42)
    ink.text((80, 205), "Inventário de volumes", fill=49, font_size=30)
    for y in (308, 485, 671, 820):
        ink.line((80, y, 953, y), fill=161, width=2)
    ink.text((91, 330), "Tipo de registro", fill=72, font_size=24)
    ink.text((91, 395), "Transferência de custódia", fill=42, font_size=30)
    ink.text((91, 504), "Lote auxiliar", fill=72, font_size=24)
    ink.text((91, 569), str(380514 + 59 * index), fill=42, font_size=35)
    ink.line((435, 486, 435, 670), fill=161, width=2)
    ink.text((461, 504), "Identificador do volume", fill=72, font_size=24)
    ink.text((91, 698), "Conferência de localização", fill=72, font_size=24)
    for x in (94, 328, 562, 796):
        ink.rectangle((x, 755, x + 24, 779), outline=153, width=2)
    return page, (460, 551, 455, 108)


def routing_page(index):
    page = Image.new("L", (1360, 910), 233)
    ink = ImageDraw.Draw(page)
    ink.rectangle((64, 52, 1300, 854), outline=168, width=3)
    ink.rectangle((64, 52, 1300, 162), fill=46)
    ink.text((95, 77), "GUIA FICTÍCIA DE TRÂNSITO", fill=240, font_size=42)
    ink.text((96, 205), "Saída do posto de conferência", fill=48, font_size=34)
    ink.rectangle((93, 314, 795, 707), fill=219)
    ink.text((121, 342), "Rastreio local", fill=62, font_size=25)
    ink.line((124, 518, 762, 518), fill=141, width=2)
    ink.text((121, 557), "Conferente", fill=65, font_size=25)
    ink.line((124, 647, 762, 647), fill=153, width=2)
    ink.text((852, 350), "Referência auxiliar", fill=69, font_size=25)
    ink.text((852, 435), str(704317 + 79 * index), fill=45, font_size=35)
    return page, (185, 392, 558, 112)


def write_code(page, box, value, index, second_batch):
    x, y, width, height = box
    field = page.crop((x, y, x + width, y + height))
    ink = ImageDraw.Draw(field)
    rng = Random(731 + index + 50 * second_batch)
    for offset in range(height):
        if second_batch:
            # Broad crease shadow runs through the label.
            shade = 231 - max(0, 46 - abs(offset - 53)) // 2
        else:
            # Horizontal streaks in a faded office copy.
            shade = 243 - (19 if (offset + index) % 13 in (0, 1) else 0)
        ink.line((0, offset, width - 1, offset), fill=shade)
    for _ in range(90):
        ink.point((rng.randrange(width), rng.randrange(height)), rng.randrange(151, 219))
    glyphs = Image.new("L", field.size)
    draw = ImageDraw.Draw(glyphs)
    size = (46, 52, 56)[index % 3] if second_batch else (40, 45, 50)[index % 3]
    font = ImageFont.load_default(size=size)
    x_anchor = width - 38 if second_batch else 35
    alignment = "rm" if second_batch else "lm"
    draw.text((x_anchor, height // 2), value, font=font, fill=255, anchor=alignment)
    angle = (-2.8, 1.3, 3.2)[index % 3] if second_batch else (-0.5, 0.8, 1.6)[index % 3]
    glyphs = glyphs.rotate(angle, resample=Image.Resampling.BICUBIC)
    field.paste((67, 81, 53)[index % 3] if second_batch else (82, 48, 71)[index % 3],
                (0, 0, width, height), glyphs)
    blur = (0.85, 1.15, 0.65)[index % 3] if second_batch else (0.6, 0.85, 1.05)[index % 3]
    page.paste(field.filter(ImageFilter.GaussianBlur(blur)), (x, y))


def generate(folder):
    """Generate PDF IDs 10–29 and return the v105 field-reference shape."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    refs = []
    for group, layout in zip(CASES, (inventory_page, routing_page), strict=True):
        second_batch = layout is routing_page
        for index, value in enumerate(CASES[group]):
            doc_id = str(10 + len(refs))
            page, (x, y, width, height) = layout(index)
            write_code(page, (x, y, width, height), value, index, second_batch)
            quality = (40, 52, 61)[index % 3] if second_batch else (57, 72, 48)[index % 3]
            pdf_width, pdf_height = page.width / 2, page.height / 2
            with BytesIO() as raster:
                page.save(raster, "JPEG", quality=quality)
                pdf = Canvas(str(folder / f"{doc_id}.pdf"), pagesize=(pdf_width, pdf_height),
                             invariant=True)
                pdf.drawImage(ImageReader(raster), 0, 0, pdf_width, pdf_height)
                pdf.showPage()
                pdf.save()
            box = dict(x=round(100 * x / page.width, 1), y=round(100 * y / page.height, 1),
                       width=round(100 * width / page.width, 1),
                       height=round(100 * height / page.height, 1))
            kind = "blank" if not value else "code" if value.isdecimal() else "mixed"
            refs.append(dict(id=doc_id, kind=kind, group=group, target=value, box=box))
    return refs
