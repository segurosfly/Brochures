"""Genera las imágenes de Comercial desde campana.json y los archivos de marca."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

AQUI = Path(__file__).resolve().parent
MARCA = AQUI.parents[2] / "SegurosFly-AI-System/01_BRAND"
campana = json.loads((AQUI / "campana.json").read_text())
fondo = Image.open(AQUI / "media/ventanilla.jpg").convert("RGB")
original = Image.open(MARCA / "logo/logo_blanco_fondo_oscuro.png").convert("RGBA")
logo = original.crop(original.getbbox())
formatos = {"chat": (1080, 1080), "estado": (1080, 1920), "hsm": (1600, 837)}
oro = "#F8B133"
def pieza(tema, formato):
    w, h = formatos[formato]
    im = ImageOps.fit(fondo, (w, h), centering=(.6, .5))
    rampa = Image.new("L", (1, h))
    rampa.putdata([int(80 + 153 * (y/h)**1.15) for y in range(h)])
    im.paste((6, 24, 40), (0, 0, w, h), rampa.resize((w, h)))
    d = ImageDraw.Draw(im)
    x = int(w * .075)
    u = min(w, h)
    def linea(txt, pos, tam, estilo="Black", color="white"):
        size = round(tam*u)
        while True:
            f = ImageFont.truetype(str(MARCA / f"fonts/Exo2-{estilo}.otf"), size)
            if d.textlength(txt, font=f) <= w - 2*x or size <= 12:
                break
            size -= 1
        d.text((x,round(pos*h)), txt, font=f, fill=color, anchor="lm")
    ancho = round(u*.26)
    marca = logo.resize((ancho,round(ancho*logo.height/logo.width)),Image.Resampling.LANCZOS)
    im.paste(marca,(x,round(.075*h)),marca)
    linea("CYBER WEEK",.28,.048,"BlackItalic",oro)
    for pos, txt in zip([.495 - .100 * u/h, .495], tema["titulo"]):
        linea(txt,pos,.098)
    linea(campana["oferta"],.66,.114,"Black",oro)
    linea(campana["producto"],.66 + .092 * u/h,.041,"SemiBold")
    linea(tema["apoyo"],.833,.031,"SemiBold")
    d.line((x,.89*h,w-x,.89*h),fill="#7a93a4",width=2)
    linea("30 NOV — 7 DIC 2026    /    segurosfly.com",.925,.027,"SemiBold")
    im.save(AQUI / f"piezas/{tema['id']}-{formato}.jpg",quality=89,optimize=True)
for tema in campana["temas"]:
    for formato in formatos:
        if formato != "hsm" or tema["id"] == "general":
            pieza(tema,formato)

from html import escape

def tarjeta(tema):
    ficha = []
    for formato, (w, h) in formatos.items():
        if formato == "hsm" and tema["id"] != "general":
            continue
        etiqueta = {"hsm": "Plantilla HSM", "chat": "Chat", "estado": "Estados"}[formato]
        ruta = f"piezas/{tema['id']}-{formato}.jpg"
        titulo = escape(tema["nombre"])
        ficha.append(f'''<div class="fmt fmt-{formato}"><a href="{ruta}" target="_blank" rel="noopener"><img loading="lazy" width="{w}" height="{h}" style="height:auto" src="{ruta}" alt="{titulo} · {etiqueta}"></a><div class="kb"><b>{etiqueta}</b><span>{w} × {h}</span><div class="acciones no-print"><button data-imagen="{ruta}">Copiar imagen</button><a class="btn" href="{ruta}" download>Descargar</a></div></div></div>''')
    return f'''<article class="tema" id="tema-{tema['id']}"><h3>{escape(tema["nombre"])} <span class="tag">{escape(tema["etiqueta"])}</span><small>{escape(tema["uso"])}</small></h3><div class="fmts">{''.join(ficha)}</div><div class="msg"><div class="mh"><b>Mensaje sugerido</b><button class="no-print" data-texto>Copiar texto</button></div><textarea aria-label="Mensaje de {escape(tema["nombre"])}" readonly rows="3">{escape(tema["mensaje"])}</textarea></div></article>'''
plantilla = (AQUI / "pagina.html").read_text()
opciones = [f'<option value="tema-{t["id"]}">{escape(t["nombre"])}</option>' for t in campana["temas"]]
(AQUI / "index.html").write_text(plantilla.replace("<!--OPCIONES-->", "".join(opciones)).replace("<!--PIEZAS-->", "\n".join(map(tarjeta,campana["temas"]))))
