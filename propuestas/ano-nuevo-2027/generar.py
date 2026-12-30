"""Genera las imágenes de Comercial y la página desde campana.json y los archivos de marca.

Uso: python3 generar.py            (imágenes + index.html)
     python3 generar.py --pagina   (solo index.html)

Año Nuevo 2027 usa las fotos de la portada: caras a la vista y la foto se apaga hacia el azul donde empieza el texto.
En un título, *así* sale en dorado. Regla de legibilidad (03/12/2026): en WhatsApp la pieza se ve a ~330 px de ancho,
así que nada por debajo de 30 px en 1600 × 837 ni de 30 px en 1080.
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
AZUL, ORO = (11, 31, 49), "#F8B133"
FORMATOS = {"hsm": (1600, 837), "chat": (1080, 1080), "estado": (1080, 1920)}
# Dónde está la pareja en cada foto (centro horizontal, de 0 a 1).
CENTRO = {"general": .55, "mexico": .645}


def fuente(estilo, tam):
    return ImageFont.truetype(str(MARCA / f"fonts/Exo2-{estilo}.otf"), round(tam))


def fundido(puntos, largo):
    """Transparencia a lo largo de un eje: [(posición 0–1, opacidad 0–1), …]."""
    valores = []
    for i in range(largo):
        t = i / (largo - 1)
        for (a, va), (b, vb) in zip(puntos, puntos[1:]):
            if a <= t <= b:
                valores.append(round(255 * (va + (vb - va) * (t - a) / (b - a or 1))))
                break
        else:
            valores.append(round(255 * puntos[-1][1]))
    return valores


def fondo(tema, formato):
    """Azul de la campaña con la foto fundida, sin textos."""
    w, h = FORMATOS[formato]
    im = Image.new("RGB", (w, h), AZUL)
    foto = Image.open(AQUI / f"media/foto-{tema['foto']}.jpg").convert("RGB")
    if formato == "hsm":  # como la portada de computador: foto a la derecha
        ancho, alto, x0, y0 = round(w * .60), h, round(w * .40), 0
        escala = alto * 1.06 / foto.height
        mascara = Image.new("L", (ancho, 1))
        mascara.putdata(fundido([(0, 0), (.26, 1), (1, 1)], ancho))
        arriba = .05
    else:  # como la portada de celular: foto arriba, caras a la vista
        ancho, alto, x0, y0 = w, round(h * (.66 if formato == "chat" else .60)), 0, 0
        escala = (1.02 * w / 1260) if formato == "chat" else 1400 / foto.height
        mascara = Image.new("L", (1, alto))
        mascara.putdata(fundido([(0, 1), (.50, 1), (.68, .22), (1, 0)] if formato == "chat" else [(0, 1), (.54, 1), (.72, .22), (1, 0)], alto))
        arriba = {"general": .085, "mexico": .045}[tema["foto"]] if formato == "chat" else 0
    grande = foto.resize((round(foto.width * escala), round(foto.height * escala)), Image.Resampling.LANCZOS)
    cx = round(grande.width * CENTRO[tema["foto"]] - ancho * (.56 if formato == "hsm" else .5))
    cx = max(0, min(cx, grande.width - ancho))
    cy = max(0, min(round(grande.height * arriba), grande.height - alto))
    recorte = grande.crop((cx, cy, cx + ancho, cy + alto))
    im.paste(recorte, (x0, y0), mascara.resize((ancho, alto)))
    return im


def recursos():
    """recursos.js: lo que el generador dibuja en el navegador, incrustado para poder descargar la imagen."""
    ruta = AQUI / "recursos.js"
    js = ruta.read_text()
    datos = json.loads(js[js.index("{"):js.rindex("}") + 1])
    datos.pop("fondo", None)
    datos["fotos"] = {}
    for foto in CENTRO:
        chico = io.BytesIO()
        fondo({"foto": foto}, "hsm").crop((640, 0, 1600, 837)).save(chico, "JPEG", quality=86, optimize=True)
        datos["fotos"][foto] = "data:image/jpeg;base64," + base64.b64encode(chico.getvalue()).decode()
    ruta.write_text("window.CUPON_ASSETS=" + json.dumps(datos) + ";\n")


def pieza(tema, formato):
    w, h = FORMATOS[formato]
    im = fondo(tema, formato)
    d = ImageDraw.Draw(im)
    logo = Image.open(MARCA / "logo/logo_blanco_fondo_oscuro.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())

    def texto(txt, x, y, tam, estilo="Black", color="white", maximo=None, ancla="lm"):
        partes = [(p.strip("*"), ORO if p.startswith("*") else color) for p in re.split(r"(\*[^*]+\*)", txt) if p]
        while True:
            f = fuente(estilo, tam)
            total = sum(d.textlength(p, font=f) for p, _ in partes)
            if not maximo or total <= maximo or tam <= 30:
                break
            tam -= 1
        if ancla == "mm":
            x -= total / 2
        elif ancla == "rm":
            x -= total
        for p, c in partes:
            d.text((x, y), p, font=f, fill=c, anchor="lm")
            x += d.textlength(p, font=f)
        return tam

    def pegar_logo(x, y, alto_logo):
        chico = logo.resize((round(logo.width * alto_logo / logo.height), round(alto_logo)), Image.Resampling.LANCZOS)
        im.paste(chico, (round(x), round(y)), chico)

    def pastilla(txt, cx_, cy_, tam):
        f = fuente("Black", tam)
        largo = d.textlength(txt, font=f)
        d.rounded_rectangle((cx_ - largo / 2 - 30, cy_ - tam * .85, cx_ + largo / 2 + 30, cy_ + tam * .85), radius=tam, fill=AZUL)
        d.text((cx_, cy_), txt, font=f, fill=ORO, anchor="mm")

    if formato == "hsm":
        x, maximo = 76, 680
        pegar_logo(x - 4, 50, 112)
        texto("PROMO AÑO NUEVO", x, 232, 40, color=ORO)
        tam = min(texto_max(d, t, 84, 690) for t in tema["titulo"])
        texto(tema["titulo"][0], x, 316, tam)
        texto(tema["titulo"][1], x, 316 + tam * 1.1, tam)
        texto(campana["oferta"], x, 530, 138, color=ORO)
        texto(campana["producto"], x, 622, 42, "SemiBold")
        texto(tema["apoyo"], x, 706, 36, "Black", maximo=maximo)
        texto("segurosfly.com", x, 772, 34, "SemiBold", color="#c9d6e2")
    else:
        m = w / 2
        y = {"chat": dict(p=476, t=560, o=776, s=868, a=936, pie=1018), "estado": dict(p=850, t=968, o=1250, s=1364, a=1448, pie=1580)}[formato]
        base = 88 if formato == "chat" else 104
        pastilla("PROMO AÑO NUEVO", m, y["p"], 34 if formato == "chat" else 40)
        tam = min(texto_max(d, t, base, w - 110) for t in tema["titulo"])
        texto(tema["titulo"][0], m, y["t"], tam, ancla="mm")
        texto(tema["titulo"][1], m, y["t"] + tam * 1.1, tam, ancla="mm")
        texto(campana["oferta"], m, y["o"], 138 if formato == "chat" else 176, color=ORO, ancla="mm")
        texto(campana["producto"], m, y["s"], 44 if formato == "chat" else 50, "SemiBold", ancla="mm")
        texto(tema["apoyo"], m, y["a"], 38 if formato == "chat" else 44, maximo=w - 110, ancla="mm")
        alto_logo = 82 if formato == "chat" else 104
        pegar_logo(56, y["pie"] - alto_logo / 2, alto_logo)
        texto("segurosfly.com", w - 56, y["pie"] + 4, 38 if formato == "chat" else 44, "SemiBold", color="#c9d6e2", ancla="rm")
    im.save(AQUI / f"piezas/{tema['id']}-{formato}.jpg", quality=88, optimize=True)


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


if __name__ == "__main__":
    if "--pagina" not in sys.argv:
        recursos()
        for tema in campana["temas"]:
            for formato in FORMATOS:
                pieza(tema, formato)
    plantilla = (AQUI / "pagina.html").read_text()
    opciones = [f'<option value="tema-{t["id"]}">{escape(t["nombre"])}</option>' for t in campana["temas"]]
    (AQUI / "index.html").write_text(plantilla.replace("<!--OPCIONES-->", "".join(opciones)).replace("<!--PIEZAS-->", "\n".join(map(tarjeta, campana["temas"]))))
