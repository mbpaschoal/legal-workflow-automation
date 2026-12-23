"""Original synthetic field controls, fixed before OCR execution."""
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


CASES = {
    "a": (
        "70436", "000615", "4918703", "02658", "78364421", "003720591",
        "59173", "02861472", "941307862", "0094612", "", "", "4O7308", "28I619",
    ),
    "b": (
        "00519", "874506", "0609513", "28754", "00947328", "714958236",
        "56093817", "002341067", "7248163", "031729", "", "", "730O62", "I40918",
    ),
}


def _portrait(index):
    page = Image.new("RGB", (1000, 1400), "#f8f6ef")
    draw = ImageDraw.Draw(page)
    draw.text((80, 110), "REGISTRO SINTÉTICO", font_size=48, fill="#24242b")
    draw.text((82, 189), "Formulário interno de treinamento", font_size=28, fill="#404047")
    draw.line((82, 255, 925, 255), fill="#817b73", width=3)
    draw.rectangle((82, 450, 925, 623), outline="#817b73", width=2)
    draw.text((98, 470), "Controle lateral", font_size=22, fill="#404047")
    draw.text((360, 470), "Referência", font_size=22, fill="#404047")
    draw.text((330, 538), str(81264 + 37 * index), anchor="rm", font_size=31, fill="#262626")
    draw.line((344, 451, 344, 622), fill="#817b73", width=2)
    return page, (360, 512, 320, 72)


def _landscape(index):
    page = Image.new("RGB", (1200, 900), "#e8edf0")
    draw = ImageDraw.Draw(page)
    draw.rectangle((50, 55, 320, 845), fill="#243743")
    draw.text((75, 108), "ARQUIVO DE TESTE", font_size=25, fill="white")
    draw.text((75, 156), "Ficha sintética", font_size=26, fill="#d3e4eb")
    draw.text((386, 178), "Inventário de protocolo", font_size=44, fill="#243743")
    for y in (270, 342, 414, 486):
        draw.line((388, y, 1100, y), fill="#aebbc4", width=2)
    draw.rectangle((388, 590, 1100, 762), fill="#cdd8e0")
    draw.text((406, 613), "Etiqueta", font_size=26, fill="#243743")
    draw.text((905, 613), "Série", font_size=26, fill="#243743")
    draw.text((905, 693), str(645708 + 53 * index), anchor="lm", font_size=36, fill="#243743")
    return page, (462, 654, 408, 78)


def _field(size, value, group, index):
    width, height = size
    field = Image.new("RGB", size)
    draw = ImageDraw.Draw(field)
    base = (244, 227, 236, 216)[index % 4]
    for x in range(width):
        distance = abs(x / (width - 1) - 0.5)
        luminance = base - round(48 * distance ** 2)
        tint = (0, 2, 6) if group == "b" else (4, 2, 0)
        draw.line((x, 0, x, height), fill=tuple(luminance + channel for channel in tint))
    ink = Image.new("RGBA", size)
    anchor = "rm" if group == "b" else "lm"
    x = width - 30 if group == "b" else 23
    font_size = (34, 37, 41)[index % 3] + (4 if group == "b" else 0)
    ImageDraw.Draw(ink).text((x, height // 2), value, anchor=anchor, font_size=font_size,
                             fill=(29, 29, 30, 255))
    angle = (-2.6, 1.7, 2.4, -1.2)[index % 4]
    tilted = ink.rotate(angle, Image.Resampling.BICUBIC)
    field.paste(tilted, mask=tilted.getchannel("A"))
    return field.filter(ImageFilter.GaussianBlur((0.45, 0.7, 0.95)[index % 3]))


def generate(folder):
    """Write two independent batches and return exact field references."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    refs = []
    for group, layout in (("a", _portrait), ("b", _landscape)):
        for index, value in enumerate(CASES[group]):
            doc_id = str(50 + len(refs))
            page, (x, y, width, height) = layout(index)
            page.paste(_field((width, height), value, group, index), (x, y))
            with BytesIO() as raster:
                page.save(raster, "JPEG", quality=(46, 58, 65, 72)[index % 4])
                pdf = Canvas(str(folder / f"{doc_id}.pdf"),
                             pagesize=(page.width / 2, page.height / 2), invariant=True)
                pdf.drawImage(ImageReader(raster), 0, 0, page.width / 2, page.height / 2)
                pdf.showPage()
                pdf.save()
            kind = "blank" if not value else "code" if value.isdecimal() else "mixed"
            box = dict(x=round(100 * x / page.width, 1), y=round(100 * y / page.height, 1),
                       width=round(100 * width / page.width, 1), height=round(100 * height / page.height, 1))
            refs.append(dict(id=doc_id, kind=kind, group=group, target=value, box=box))
    return refs
