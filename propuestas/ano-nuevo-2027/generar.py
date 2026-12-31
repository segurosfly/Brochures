"""Genera las imágenes de Comercial y la página desde campana.json y los archivos de marca.

Uso: python3 generar.py            (imágenes por tema + index.html)
     python3 generar.py --pagina   (solo index.html)

Diseño del 30/12/2026 (Wilker): el 2027 con una ventanilla de avión en el cero; la foto de la ventanilla cambia por tema
(media/ventana-*.jpg, ya recortadas) y por destino (los mismos 18 de la imagen destacada del enlace de la cotización,
paginaweb-nextjs/public/images/cotizaciones, en orden de más a menos cotizados). Colores sólidos, sin fundidos. En un título, *así* sale en dorado.
Las cinco extra-NN-hsm.jpg salen del generador de la página («Extra + Plan Plus»), no de aquí. Las de vidrio, de vidrio.py.
Regla de legibilidad (03/12/2026): en WhatsApp la pieza se ve a ~330 px de ancho, así que nada por debajo de 30 px.
"""
import base64
import io
import json
import re
import sys
from html import escape
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
MARCA = AQUI.parents[2] / "SegurosFly-AI-System/01_BRAND"
campana = json.loads((AQUI / "campana.json").read_text())
AZUL, ORO = "#123550", "#F8B133"
FORMATOS = {"hsm": (1600, 837), "chat": (1080, 1080), "estado": (1080, 1920)}
# Fotos que ofrece el generador para «Extra + Plan Plus».
FOTOS_EXTRA = ["pareja", "mujer", "familia", "ala", "mayores", "metro"]


def fuente(estilo, tam):
    return ImageFont.truetype(str(MARCA / f"fonts/Exo2-{estilo}.otf"), round(tam))


def ovalo(w, h):
    """Máscara de la ventanilla: rectángulo con esquinas elípticas (46 % × 36 %), suavizada."""
    e = 4
    m = Image.new("L", (w * e, h * e), 0)
    d = ImageDraw.Draw(m)
    rx, ry = round(w * e * .46), round(h * e * .36)
    d.rectangle((rx, 0, w * e - rx, h * e), fill=255)
    d.rectangle((0, ry, w * e, h * e - ry), fill=255)
    for x in (0, w * e - 2 * rx - 1):
        for y in (0, h * e - 2 * ry - 1):
            d.ellipse((x, y, x + 2 * rx, y + 2 * ry), fill=255)
    return m.resize((w, h), Image.Resampling.LANCZOS)


def ventanilla(im, foto, x, y, w, h):
    x, y, w, h = map(round, (x, y, w, h))
    im.paste("white", (x, y), ovalo(w, h))
    bx, by = round(w * .1), round(h * .075)
    iw, ih = w - 2 * bx, h - 2 * by
    dentro = Image.open(AQUI / f"media/ventana-{foto}.jpg").convert("RGB")
    e = max(iw / dentro.width, ih / dentro.height)
    dentro = dentro.resize((max(iw, round(dentro.width * e)), max(ih, round(dentro.height * e))), Image.Resampling.LANCZOS)
    cx, cy = (dentro.width - iw) // 2, (dentro.height - ih) // 2
    im.paste(dentro.crop((cx, cy, cx + iw, cy + ih)), (x + bx, y + by), ovalo(iw, ih))


def anio(im, d, foto, x, base, tam):
    """2027 en dorado, con la ventanilla en lugar del cero. `base` es la línea donde se apoyan los números."""
    f = fuente("Black", tam)
    d.text((x, base), "2", font=f, fill=ORO, anchor="ls")
    x += d.textlength("2", font=f) + tam * .01
    w, h = tam * .54, tam * .735
    ventanilla(im, foto, x, base - tam * .35 - h / 2, w, h)
    x += w + tam * .022
    d.text((x, base), "27", font=f, fill=ORO, anchor="ls")


def recursos():
    """recursos.js: lo que el generador dibuja en el navegador, incrustado para poder descargar la imagen."""
    ruta = AQUI / "recursos.js"
    js = ruta.read_text()
    datos = json.loads(js[js.index("{"):js.rindex("}") + 1])
    datos.pop("fondo", None)
    datos["fotos"] = {}
    for foto in FOTOS_EXTRA + [d["foto"] for d in campana["destinos"]]:
        chico = io.BytesIO()
        Image.open(AQUI / f"media/ventana-{foto}.jpg").convert("RGB").resize((240, 347), Image.Resampling.LANCZOS).save(chico, "JPEG", quality=84, optimize=True)
        datos["fotos"][foto] = "data:image/jpeg;base64," + base64.b64encode(chico.getvalue()).decode()
    ruta.write_text("window.CUPON_ASSETS=" + json.dumps(datos) + ";\n")


def pieza(tema, formato):
    w, h = FORMATOS[formato]
    im = Image.new("RGB", (w, h), AZUL)
    d = ImageDraw.Draw(im)
    logo = Image.open(MARCA / "logo/logo_blanco_fondo_oscuro.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())

    def texto(txt, x, y, tam, estilo="Black", color="white", ancla="ls"):
        partes = [(p.strip("*"), ORO if p.startswith("*") else color) for p in re.split(r"(\*[^*]+\*)", txt) if p]
        f = fuente(estilo, tam)
        if ancla == "rs":
            x -= sum(d.textlength(p, font=f) for p, _ in partes)
        for p, c in partes:
            d.text((x, y), p, font=f, fill=c, anchor="ls")
            x += d.textlength(p, font=f)
        return x

    def pegar_logo(x, y, alto):
        chico = logo.resize((round(logo.width * alto / logo.height), round(alto)), Image.Resampling.LANCZOS)
        im.paste(chico, (round(x if x >= 0 else w + x - chico.width), round(y)), chico)

    def titulo(x, y, tam, maximo):
        tam = min(texto_max(d, t, tam, maximo) for t in tema["titulo"])
        texto(tema["titulo"][0], x, y, tam)
        texto(tema["titulo"][1], x, y + tam * 1.03, tam)

    pct, off = campana["oferta"].split()

    def oferta(x, y, tam):
        texto(off, texto(pct, x, y, tam, color=AZUL) + tam * .13, y, tam * .53, color=AZUL)

    if formato == "hsm":
        anio(im, d, tema["foto"], 52, 459, 536)
        pegar_logo(-44, 54, 106)
        titulo(64, 604, 84, 860)
        texto(tema["apoyo"], 66, 774, 36, "SemiBold")
        d.rectangle((w - 624, h - 326, w, h), fill=ORO)
        oferta(w - 572, h - 118, 164)
        texto(campana["producto"], w - 572, h - 48, 42, "SemiBold", AZUL)
    elif formato == "chat":
        pegar_logo(52, 44, 124)
        texto("PROMO AÑO NUEVO", w - 56, 126, 44, color=ORO, ancla="rs")
        anio(im, d, tema["foto"], 42, 518, 418)
        titulo(56, 642, 92, w - 110)
        d.rectangle((0, h - 300, w, h), fill=ORO)
        oferta(52, h - 78, 200)
        corte = campana["producto"].rsplit(" de ", 1)
        texto(corte[0], w - 52, h - 130, 42, "SemiBold", AZUL, "rs")
        texto("de " + corte[1], w - 52, h - 80, 42, "SemiBold", AZUL, "rs")
    else:  # estados: arriba y abajo quedan libres para los botones de WhatsApp
        pegar_logo(64, 250, 140)
        texto("PROMO AÑO NUEVO", w - 64, 342, 46, color=ORO, ancla="rs")
        anio(im, d, tema["foto"], 42, 778, 418)
        titulo(64, 952, 100, w - 128)
        texto(tema["apoyo"], 66, 1150, 44, "SemiBold")
        d.rectangle((0, 1230, w, 1606), fill=ORO)
        oferta(60, 1482, 220)
        texto(campana["producto"], 66, 1560, 46, "SemiBold", AZUL)
    im.save(AQUI / f"piezas/{tema['id']}-{formato}.jpg", quality=90, optimize=True)


def por_destino(destino):
    """El destino como un tema más: misma pieza, con su foto y su nombre en el titular."""
    return {"id": f"destino-{destino['id']}", "foto": destino["foto"],
            "titulo": ["Este año *SÍ* viajas", destino["hacia"] + "."], "apoyo": "Con asistencia médica internacional 24/7"}


def texto_max(d, txt, tam, maximo):
    limpio = txt.replace("*", "")
    while d.textlength(limpio, font=fuente("Black", tam)) > maximo and tam > 40:
        tam -= 1
    return tam


def tarjeta(tema):
    ficha = []
    for formato, (w, h) in FORMATOS.items():
        etiqueta = {"hsm": "Plantilla HSM", "chat": "Chat", "estado": "Estados"}[formato]
        ruta = f"piezas/{tema['id']}-{formato}.jpg"
        titulo = escape(tema["nombre"])
        ficha.append(f'''<div class="fmt fmt-{formato}"><a href="{ruta}" target="_blank" rel="noopener"><img loading="lazy" width="{w}" height="{h}" style="height:auto" src="{ruta}" alt="{titulo} · {etiqueta}"></a><div class="kb"><b>{etiqueta}</b><span>{w} × {h}</span><div class="acciones no-print"><button data-imagen="{ruta}">Copiar imagen</button><a class="btn" href="{ruta}" download="ano-nuevo-{tema['id']}-{formato}.jpg">Descargar</a></div></div></div>''')
    return f'''<article class="tema" id="tema-{tema['id']}"><h3>{escape(tema["nombre"])} <span class="tag">{escape(tema["etiqueta"])}</span><small>{escape(tema["uso"])}</small></h3><div class="fmts">{''.join(ficha)}</div><div class="msg"><div class="mh"><b>Mensaje sugerido</b><button class="no-print" data-texto>Copiar texto</button></div><textarea aria-label="Mensaje de {escape(tema["nombre"])}" readonly rows="3">{escape(tema["mensaje"])}</textarea></div></article>'''


def tarjeta_plantilla(p):
    """Sección 4: una plantilla de Kommo con sus dos imágenes, el texto final y los botones."""
    ficha = ""
    for diseno, ruta in (("Ventanilla de avión", f"piezas/{p.get('ventanilla', p['imagen'])}-hsm.jpg"), ("2027 de vidrio", f"piezas/vidrio/{p['imagen']}-hsm.jpg")):
        baja = f"hsm-{p['imagen']}{'-vidrio' if 'vidrio/' in ruta else ''}.jpg"
        ficha += f'''<div class="fmt"><a href="{ruta}" target="_blank" rel="noopener"><img loading="lazy" width="1600" height="837" style="height:auto" src="{ruta}" alt="{escape(p['nombre'])} · {diseno}"></a><div class="kb"><b>{diseno}</b><div class="acciones no-print"><button data-imagen="{ruta}">Copiar imagen</button><a class="btn" href="{ruta}" download="{baja}">Descargar</a></div></div></div>'''
    aviso = f'<p class="aviso">{escape(p["aviso"])}</p>' if p.get("aviso") else ""
    botones = " · ".join(map(escape, p["botones"]))
    return f'''<article class="tema plantilla" id="hsm-{p['imagen']}"><h3>{escape(p["nombre"])} <span class="tag">{escape(p["vale"])}</span><small>Reemplaza a «{escape(p["parte"])}»</small></h3>{aviso}<div class="fmts dos">{ficha}</div><div class="msg"><div class="mh"><b>Texto de la plantilla</b><button class="no-print" data-texto>Copiar texto</button></div><textarea aria-label="Texto de {escape(p["nombre"])}" readonly rows="{p["texto"].count(chr(10)) + 2}">{escape(p["texto"])}</textarea><p><b>Botones:</b> {botones}</p></div></article>'''


def tarjeta_destino():
    """Una sola tarjeta con desplegable: generador.js cambia las imágenes y el mensaje."""
    base = tarjeta({"id": "destino-em", "nombre": "Imagen por destino", "etiqueta": "Destino",
                    "uso": "La foto y el titular cambian con el destino.", "mensaje": ""})
    opciones = "".join(f'<option value="{d["id"]}">{escape(d["nombre"])}</option>' for d in campana["destinos"])
    selector = f'<p class="elige"><label for="destino">Destino del viajero </label><select id="destino">{opciones}</select></p>'
    datos = json.dumps({d["id"]: d["hacia"] for d in campana["destinos"]}, ensure_ascii=False)
    return base.replace('id="tema-destino-em"', 'id="tema-destino"').replace("</h3>", "</h3>" + selector, 1) + f"<script>window.DESTINOS={datos}</script>"


if __name__ == "__main__":
    if "--pagina" not in sys.argv:
        recursos()
        for tema in campana["temas"] + [por_destino(d) for d in campana["destinos"]]:
            for formato in FORMATOS:
                pieza(tema, formato)
    plantilla = (AQUI / "pagina.html").read_text()
    opciones = ['<option value="tema-destino">Imagen por destino</option>'] + [f'<option value="tema-{t["id"]}">{escape(t["nombre"])}</option>' for t in campana["temas"]]
    (AQUI / "index.html").write_text(plantilla.replace("<!--OPCIONES-->", "".join(opciones)).replace("<!--PIEZAS-->", "\n".join([tarjeta_destino(), *map(tarjeta, campana["temas"])])).replace("<!--PLANTILLAS-->", "\n".join(map(tarjeta_plantilla, campana["plantillas"]))).replace("<!--VIDRIO-FOTOS-->", json.dumps({"pareja": "recuperacion", "mujer": "mexico", "familia": "juntos", "mayores": "vuelo", "metro": "esim", "ala": "general", **{d["foto"]: "destino-" + d["id"] for d in campana["destinos"]}})).replace("<!--FOTOS-DESTINO-->", "".join(f'<option value="{d["foto"]}">{escape(d["nombre"])}</option>' for d in campana["destinos"])))
