"""Frozen synthetic challenge controls for isolated field recognition."""
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


TARGETS = (
    "79421", "53807", "04763", "710584", "", "032967", "894726",
    "7821643", "8612957", "00037645", "750348610", "002854967", "", "615943728",
)


def _ink(target, index, size):
    field_width, field_height = size
    mask = Image.new("L", size)
    if not target:
        return mask

    height = (25, 34, 29, 36, 28)[index % 5]
    if index % 2:
        font = ImageFont.load_default_imagefont()
        resampling = Image.Resampling.NEAREST
    else:
        font = ImageFont.load_default(size=height * 2)
        resampling = Image.Resampling.BICUBIC
    left, top, right, bottom = font.getbbox(target)
    glyphs = Image.new("L", (right - left, bottom - top))
    ImageDraw.Draw(glyphs).text((-left, -top), target, font=font, fill=255)
    tight = glyphs.crop(glyphs.getbbox())
    width = round(height * tight.width / tight.height * (0.89, 1.08, 0.95)[index % 3])
    digits = tight.resize((width, height), resampling)
    mask.paste(digits, ((field_width - width) // 2, (field_height - height) // 2))
    return mask.rotate((-3.4, 2.8, -1.4, 3.8)[index % 4], Image.Resampling.BICUBIC)


def _card(index, target):
    page = Image.new("L", (1100, 1100), 220)
    draw = ImageDraw.Draw(page)
    draw.rectangle((74, 98, 1026, 1002), fill=133)
    draw.rectangle((64, 87, 1016, 991), fill=244)
    draw.rectangle((64, 87, 1016, 172), fill=66)
    draw.text((106, 110), "CARTÃO DE CONFERÊNCIA", font_size=34, fill=241)
    draw.text((106, 204), "Oficina documental simulada", font_size=26, fill=69)
    draw.rounded_rectangle((104, 294, 982, 645), radius=14, outline=109, width=3)
    draw.line((536, 294, 536, 645), fill=109, width=3)
    draw.rectangle((104, 725, 982, 923), fill=229)
    draw.text((126, 759), "Área de observações", font_size=25, fill=93)
    draw.line((126, 834, 951, 834), fill=160, width=2)
    draw.line((126, 884, 951, 884), fill=160, width=2)

    x, other = (146, 583) if index % 3 == 0 else (583, 146)
    y = 414 + 22 * (index % 3)
    width, height = 330, 82
    draw.text((x + 2, y - 38), "Chave", font_size=25, fill=55)
    draw.text((other + 2, y - 38), "Controle contíguo", font_size=25, fill=65)
    draw.rectangle((other, y, other + width, y + height), fill=230, outline=140, width=2)
    draw.text((other + width // 2, y + height // 2), str(658039 + 61 * index),
              anchor="mm", font_size=32, fill=75)

    field = Image.new("L", (width, height))
    field_draw = ImageDraw.Draw(field)
    for col in range(width):
        shadow = max(0, 1 - abs(col / width - (0.19, 0.64)[index % 2]) * 3)
        background = 236 - round(shadow * (19, 33, 48)[index % 3])
        field_draw.line((col, 0, col, height), fill=background)
    mask = _ink(target, index, field.size)
    field.paste((47, 78, 59, 90)[index % 4], mask=mask)
    page.paste(field, (x, y))
    page = page.filter(ImageFilter.GaussianBlur((0.48, 0.75, 1.06, 0.85)[index % 4]))
    return page, (x, y, width, height)


def generate(folder):
    """Write independent challenge PDFs and return their exact references."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    refs = []
    for index, target in enumerate(TARGETS):
        doc_id = str(10 + index)
        page, (x, y, width, height) = _card(index, target)
        page_width, page_height = page.width / 2, page.height / 2
        with BytesIO() as raster:
            page.save(raster, "JPEG", quality=(50, 37, 59, 27, 45)[index % 5])
            pdf = Canvas(str(folder / f"{doc_id}.pdf"), pagesize=(page_width, page_height), invariant=True)
            pdf.drawImage(ImageReader(raster), 0, 0, page_width, page_height)
            pdf.showPage()
            pdf.save()
        box = dict(x=round(100 * x / page.width, 1), y=round(100 * y / page.height, 1),
                   width=round(100 * width / page.width, 1), height=round(100 * height / page.height, 1))
        refs.append(dict(id=doc_id, kind="code" if target else "blank", group="d", target=target, box=box))
    return refs
