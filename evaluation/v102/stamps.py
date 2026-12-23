"""Generate an independent, synthetic protocol-date control. No case data."""
from io import BytesIO
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


def generate(folder):
    folder.mkdir(exist_ok=True, parents=True)
    refs = []
    for n, date in enumerate(["17/08/2012", "30/11/2018", "09/05/2006", "29/02/2016",
                              "22/03/2021", "04/07/2019", "16/12/2013", "25/09/2024", "", ""]):
        num = str(100+n)
        page = Image.new("RGB", (1200, 1600), "white")
        body = ImageDraw.Draw(page)
        body.text((90, 450), "INICIAL FICTÍCIA" if n%2 else "CONTESTAÇÃO FICTÍCIA", fill="black", font_size=45)
        body.text((90, 610), "O contrato não foi assinado em 11/01/2000.", fill="black", font_size=34)
        stamp = Image.new("RGB", (360, 180), "white")
        ink = ("#191919", "#183581", "#853635", "#555555")[n%4]
        d = ImageDraw.Draw(stamp)
        d.text((25, 20), "PROTOCOLO DE TESTE", fill=ink, font_size=22)
        if date:
            d.text((25, 68), date, fill=ink, font_size=28 if n%2 else 24)
        for i in range(26):
            d.rectangle((24+i*10, 113, 26+i*10+i%4, 150), fill=ink)
        stamp = stamp.rotate((n%5-2)*.75, Image.Resampling.BICUBIC, fillcolor="white")
        stamp = stamp.filter(ImageFilter.GaussianBlur(.45 + .18*(n%3)))
        page.paste(stamp, (780, 80))
        buf = BytesIO()
        page.save(buf, "JPEG", quality=55+n)
        pdf = Canvas(str(folder/(num+".pdf")), pagesize=(600, 800), invariant=True)
        pdf.drawImage(ImageReader(buf), 0, 0, 600, 800)
        pdf.showPage()
        pdf.save()
        refs.append(dict(id=num, page=1, target=date, kind="synthetic" if date else "blank",
                         box=dict(x=66, y=8.7, width=17, height=3.1)))
    (folder/"synthetic.json").write_text(json.dumps(refs, indent=2))


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
