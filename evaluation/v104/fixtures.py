"""Generate original isolated numeric controls, never using supplied PDFs."""
from io import BytesIO

from PIL import Image, ImageDraw, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


def generate(folder):
    refs = []
    first = ("01/03/2019", "04/09/2006", "19/12/2023", "27/08/2014",
             "1.025,90", "400,00", "8.058,10", "15.509,42",
             "001230", "009801", "000405", "042011", "", "")
    second = ("30/04/2018", "19/01/2024", "11/02/2009", "27/07/2020",
              "305,49", "2.904,23", "99,00", "10.012,01",
              "009732", "054012", "024897", "000716", "", "")
    third = ("23/04/2015", "01/05/2007", "30/06/2018", "02/11/2021",
             "405,71", "8.495,31", "335,20", "17.512,09",
             "020149", "003951", "003278", "050126", "", "")
    for n, value in enumerate(first + second + third):
        page = Image.new("RGB", (1000, 1400), "white")
        draw = ImageDraw.Draw(page)
        draw.text((80, 140), "SIMULAÇÃO BANCÁRIA", font_size=38, fill="black")
        draw.text((80, 235), "O contrato foi contestado.", font_size=28, fill="black")
        draw.text((92, 520), "99999", font_size=24, fill="black")
        bg = [248, 188, 207, 230][n % 4]
        field = Image.new("L", (280, 70), bg)
        ImageDraw.Draw(field).text((22, 16), value, font_size=[26, 27, 25, 24][n % 4], fill=35)
        field = field.rotate((n % 4 - 1.5) * 1.1, Image.Resampling.BICUBIC, fillcolor=bg)
        page.paste(field.filter(ImageFilter.GaussianBlur(.4 + .2*(n % 3))), (350, 500))
        buf = BytesIO()
        page.save(buf, "JPEG", quality=47 + n)
        pdf = Canvas(str(folder/f"{n}.pdf"), pagesize=(500, 700), invariant=True)
        pdf.drawImage(ImageReader(buf), 0, 0, 500, 700)
        pdf.showPage()
        pdf.save()
        refs.append(dict(id=str(n), target=value, kind=("date", "amount", "code", "blank")[(n % 14)//4],
                         box=dict(x=35.3, y=35.9, width=27.4, height=4.6)))
    return refs
