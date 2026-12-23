"""Independent synthetic receipt controls. Freeze before any OCR execution."""
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


TARGETS = (
    "99742", "0047839", "17025164", "673019245", "", "07538", "462907",
    "006875104", "728954", "01263758", "3054792", "", "003794", "067251",
)


def _receipt(index, target):
    page = Image.new("L", (840, 1280), 190)
    draw = ImageDraw.Draw(page)
    draw.polygon(((136, 76), (768, 108), (705, 1193), (100, 1165)), fill=160)
    draw.polygon(((122, 64), (754, 96), (691, 1181), (86, 1153)), fill=237)
    draw.text((419, 161), "RECIBO DE TREINAMENTO", anchor="mm", font_size=36, fill=56)
    draw.text((419, 218), "Arquivo sintético", anchor="mm", font_size=27, fill=61)
    for y in (272, 364, 460, 905, 975, 1063):
        for x in range(164, 665, 23):
            draw.line((x, y, x + 11, y + 1), fill=161, width=2)
    draw.text((419, 1110), "Via de conferência", anchor="mm", font_size=25, fill=68)

    x = 224 + 14 * (index % 3)
    y = 597 + 17 * (index % 4)
    width, height = 358, 84
    draw.text((x + 26, y - 32), "Protocolo", font_size=25, fill=56)
    draw.line((x, y + height + 4, x + width, y + height + 4), fill=131, width=2)
    draw.text((x + 26, y + height + 17), f"Lote  {85214 + 91 * index}", font_size=28, fill=56)

    field = Image.new("L", (width, height))
    field_draw = ImageDraw.Draw(field)
    for row in range(height):
        shade = (237, 226, 234)[index % 3] - round((row / height) ** 2 * 24)
        field_draw.line((0, row, width, row), fill=shade)
    ink = Image.new("L", (width, height))
    font_size = (30, 38, 32, 42)[index % 4]
    ImageDraw.Draw(ink).text((width // 2, height // 2), target, anchor="mm",
                             fill=255, font_size=font_size)
    angle = (3.1, -2.0, -3.0, 1.2)[index % 4]
    rotated = ink.rotate(angle, Image.Resampling.BICUBIC)
    field.paste((37, 53, 45)[index % 3], mask=rotated)
    page.paste(field, (x, y))
    page = page.filter(ImageFilter.GaussianBlur((0.73, 0.43, 0.9, 0.54)[index % 4]))
    return page, (x, y, width, height)


def generate(folder):
    """Write the reserved control PDFs and return their exact field references."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    refs = []
    for index, target in enumerate(TARGETS):
        doc_id = str(80 + index)
        page, (x, y, width, height) = _receipt(index, target)
        page_width, page_height = page.width / 2, page.height / 2
        with BytesIO() as raster:
            page.save(raster, "JPEG", quality=(54, 63, 49, 58)[index % 4])
            pdf = Canvas(str(folder / f"{doc_id}.pdf"), pagesize=(page_width, page_height), invariant=True)
            pdf.drawImage(ImageReader(raster), 0, 0, page_width, page_height)
            pdf.showPage()
            pdf.save()
        box = dict(x=round(100 * x / page.width, 1), y=round(100 * y / page.height, 1),
                   width=round(100 * width / page.width, 1), height=round(100 * height / page.height, 1))
        refs.append(dict(id=doc_id, kind="code" if target else "blank", group="c", target=target, box=box))
    return refs
