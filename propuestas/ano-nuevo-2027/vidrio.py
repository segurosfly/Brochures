"""Diseño alternativo «2027 de vidrio»: la foto manda y el 2027, más grande que la foto, se ve como un vidrio plano encima.

Uso: python3 vidrio.py                        (todas: 10 temas y 18 destinos en tres formatos, y las 6 de plantillas HSM)
     python3 vidrio.py destino-us extra-25    (solo esas) → piezas/vidrio/
Necesita numpy y scipy. Los recortes de personas (media/recortes/) los hizo rembg una vez; una foto nueva con gente necesita el suyo.

Pedido de Wilker del 30/12/2026: vidrio plano, sin relieve ni sombra, y que el número no quepa: se sale por arriba y por los lados.
Dentro del número la foto se ve ampliada y más clara. Las personas quedan por delante: el número nunca les tapa la cara.
El texto va siempre sobre color sólido. Textos y oferta salen de campana.json; lo demás del estilo, de generar.py.
"""
import re
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from generar import AQUI, AZUL, FORMATOS, MARCA, ORO, campana, fuente, por_destino, texto_max

RAIZ = AQUI.parents[2]
BANCO = RAIZ / "SegurosFly-AI-System/05_CONTENT/banco_fotos"
D, H, V, P = BANCO / "destinos", BANCO / "horizontales", BANCO / "verticales", RAIZ / "partners-segurosfly/public/fondos"
PARIS, NY, FUJI = V / "europe-paris-segurosfly-vertical.jpg", H / "new-york-wide-segurosfly.jpg", D / "jp.jpg"
PAREJA, VIAJERA, MAPA = V / "pareja_roadtrip_montana.jpg", V / "woman-travel-vertical-segurosfly.jpg", V / "adultos_mayores_mapa_ciudad.jpg"
CELULAR, MOCHILA, FAMILIA = V / "hero-couple-segurosfly-principal-vertical.jpg", V / "mujer_aeropuerto_celular.jpg", V / "slide-1-vertical.jpg"
ZERMATT, ALA, NIEBLA = V / "turista_zermatt_suiza.jpg", V / "viajera_destino_vertical.jpg", dict(luz=.72)
COLA, NOMADA = V / "avion_aterrizando_llegada.jpg", H / "hero-nomada-segurosfly.jpg"

# Por formato (o «*» para los demás): foto, centro x, centro y, acercamiento, y opciones:
#   numeros=(x, arriba, ancho) del 2027 · luz<1 aclara la foto · velo = cuánto blanquea el vidrio (más = se lee mejor)
#   Si hay recorte de la foto en media/recortes/, lo recortado va por delante del número (delante=False lo evita).
FOTOS = {
    "destino-em": {"*": (D / "em.jpg", .5, .60, 1)},
    "destino-us": {"*": (NY, .47, .52, 1), "estado": (V / "new-york-segurosfly-vertical.jpg", .5, .5, 1)},
    "destino-es": {"hsm": (D / "es.jpg", .5, .42, 1), "chat": (D / "es.jpg", .5, .5, 1), "estado": (D / "es.jpg", .5, .6, 1), "op": dict(velo=.40)},
    "destino-ar": {"hsm": (D / "ar.jpg", .5, .46, 1), "chat": (D / "ar.jpg", .5, .52, 1), "estado": (D / "ar.jpg", .5, .6, 1), "op": NIEBLA},
    "destino-mx": {"hsm": (D / "mx.jpg", .5, .34, 1), "*": (D / "mx.jpg", .5, .45, 1), "op": dict(luz=.62)},
    "destino-co": {"hsm": (D / "co.jpg", .5, .45, 1), "*": (D / "co.jpg", .5, .5, 1)},
    "destino-br": {"*": (D / "br.jpg", .5, .5, 1), "estado": (D / "br.jpg", .7, .5, 1), "op": dict(luz=.85)},
    "destino-do": {"*": (D / "do.jpg", .5, .5, 1), "estado": (D / "do.jpg", .45, .5, 1)},
    "destino-cl": {"hsm": (P / "isla-de-pascua.jpg", .5, .45, 1), "*": (P / "isla-de-pascua.jpg", .33, .5, 1)},
    "destino-pa": {"hsm": (D / "pa.jpg", .5, .5, 1), "*": (D / "pa.jpg", .62, .5, 1), "op": dict(luz=.85)},
    "destino-fr": {"hsm": (PARIS, .5, .47, 1), "*": (PARIS, .5, .45, 1)},
    "destino-ca": {"hsm": (D / "ca.jpg", .5, .46, 1), "chat": (D / "ca.jpg", .5, .62, 1), "estado": (D / "ca.jpg", .5, .75, 1), "op": NIEBLA},
    "destino-jp": {"hsm": (FUJI, .5, .43, 1), "*": (FUJI, .5, .5, 1)},
    "destino-it": {"*": (P / "coliseo.jpg", .5, .45, 1), "estado": (P / "coliseo.jpg", .42, .5, 1)},
    "destino-pe": {"*": (D / "pe.jpg", .5, .5, 1), "op": dict(luz=.62)},
    "destino-pt": {"*": (D / "pt.jpg", .5, .45, 1), "estado": (D / "pt.jpg", .45, .5, 1), "op": dict(velo=.40)},
    "destino-ch": {"hsm": (ZERMATT, .5, .395, 1), "chat": (ZERMATT, .5, .42, 1), "estado": (ZERMATT, .5, .45, 1)},
    "destino-in": {"*": (P / "taj-mahal.jpg", .5, .45, 1), "estado": (P / "taj-mahal.jpg", .5, .5, 1)},
    "general": {"*": (ALA, .5, .40, 1), "op": dict(lupa=1, velo=.40)},
    "mexico": {"hsm": (H / "slide2-segurosfly.jpg", .40, .42, 1.3), "chat": (VIAJERA, .5, .45, 1), "estado": (VIAJERA, .5, .45, 1)},
    "recuperacion": {"hsm": (H / "hero-couple-segurosfly-principal.jpg", .5, .36, 1), "chat": (PAREJA, .5, .36, 1), "estado": (PAREJA, .5, .37, 1)},
    "pendiente": {"*": (D / "pe.jpg", .5, .5, 1), "op": dict(luz=.62)},
    "vuelo": {"hsm": (H / "adultosmayores-viajeros-segurosfly.jpg", .40, .52, 1.2), "chat": (MAPA, .5, .51, 1), "estado": (MAPA, .5, .5, 1)},
    "europa": {"hsm": (PARIS, .5, .47, 1), "*": (PARIS, .5, .45, 1)},
    "argentina": {"hsm": (D / "ar.jpg", .5, .46, 1), "chat": (D / "ar.jpg", .5, .52, 1), "estado": (D / "ar.jpg", .5, .6, 1), "op": NIEBLA},
    "esim": {"hsm": (H / "traveler-hero-segurosfly.jpg", .5, .5, 1), "chat": (CELULAR, .5, .405, 1), "estado": (CELULAR, .5, .35, 1)},
    "tech": {"hsm": (H / "hero-nomada-segurosfly.jpg", .5, .48, 1), "*": (MOCHILA, .5, .5, 1)},
    # Plantillas HSM: fotos sin destino reconocible, porque la plantilla lleva la misma imagen para todos los clientes.
    "extra-25": {"hsm": (COLA, .5, .46, 1)},
    "extra-20": {"hsm": (H / "traveler-hero-segurosfly.jpg", .5, .5, 1)},
    "extra-15": {"hsm": (H / "hero-couple-segurosfly-principal.jpg", .5, .36, 1)},
    "extra-10": {"hsm": (H / "slide2-segurosfly.jpg", .40, .42, 1.3)},
    "extra-05": {"hsm": (H / "slide1-segurosfly-v2.jpg", .5, .45, 1)},
    "cotizacion": {"hsm": (NOMADA, .5, .48, 1)},
    "juntos": {"hsm": (H / "slide1-segurosfly-v2.jpg", .5, .45, 1), "chat": (FAMILIA, .5, .30, 1), "estado": (FAMILIA, .5, .2, 1)},
}
ALTO_FOTO = {"hsm": 607, "chat": 690, "estado": 1190}
NUMEROS = {"hsm": (-76, -46, 1752), "chat": (-50, -30, 1180), "estado": (-50, 250, 1180)}  # más ancho que la pieza: se sale


def encuadre(im, w, h, cx, cy, zoom, luz=1):
    e = max(w / im.width, h / im.height) * zoom
    cw, ch = min(w / e, im.width), min(h / e, im.height)
    x, y = max(min(im.width * cx - cw / 2, im.width - cw), 0), max(min(im.height * cy - ch / 2, im.height - ch), 0)
    im = im.resize((w, h), Image.Resampling.LANCZOS, box=(x, y, x + cw, y + ch))
    return im if luz == 1 else im.point([min(255, round(255 * (i / 255) ** luz)) for i in range(256)] * 3)


def vidrio(foto, delante, x, arriba, ancho, texto="2027", fuera=.80, velo=.32, lupa=1.16, filo=3):
    """La foto vista a través de los números: ampliada (`lupa`) y más clara (`velo`), con un filo blanco fino. Plano."""
    w, h, s = *foto.size, 2
    l, a, r, _ = fuente("Black", 1000).getbbox(texto, anchor="ls")
    tam = ancho * 1000 / (r - l)
    capa = Image.new("L", (w * s, h * s), 0)
    ImageDraw.Draw(capa).text(((x - l * tam / 1000) * s, (arriba - a * tam / 1000) * s), texto, font=fuente("Black", tam * s), fill=255, anchor="ls")
    dentro = np.asarray(capa) > 127
    borde = Image.fromarray(((distance_transform_edt(dentro) <= filo * s) & dentro).astype("uint8") * 255)
    capa, borde = (np.asarray(c.resize((w, h), Image.Resampling.LANCZOS), "f4")[..., None] / 255 for c in (capa, borde))
    f = np.asarray(foto, "f4") / 255
    cw, ch = w / lupa, h / lupa
    g = np.asarray(foto.resize((w, h), Image.Resampling.LANCZOS, box=((w - cw) / 2, (h - ch) / 2, (w + cw) / 2, (h + ch) / 2)), "f4") / 255
    azul = np.array((18, 53, 80), "f4") / 255
    fondo = f * fuera + azul * (1 - fuera) * .6  # la foto baja un poco para que el vidrio resalte
    o = fondo * (1 - capa) + (g * (1 - velo) + velo) * capa
    o += (1 - o) * borde * .8
    if delante is not None:
        m = np.asarray(delante, "f4")[..., None] / 255
        o = o * (1 - m) + f * m
    return Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype("uint8"))


def pieza(tema, formato):
    fotos = FOTOS[tema["id"]]
    ruta, cx, cy, zoom, *propias = fotos.get(formato) or fotos["*"]
    op = {**fotos.get("op", {}), **(propias[0] if propias else {})}
    (w, h), corte = FORMATOS[formato], ALTO_FOTO[formato]
    recorte = AQUI / f"media/recortes/{ruta.stem}.png"
    delante = encuadre(Image.open(recorte).convert("L"), w, corte, cx, cy, zoom) if op.pop("delante", True) and recorte.exists() else None
    numeros = op.pop("numeros", NUMEROS[formato])
    foto = encuadre(Image.open(ruta).convert("RGB"), w, corte, cx, cy, zoom, op.pop("luz", 1))
    if delante is not None:  # con gente por delante, sin aumento: si no, la persona se repite dentro del vidrio
        op = {"lupa": 1, "velo": .40, **op}
    im = Image.new("RGB", (w, h), AZUL)
    im.paste(vidrio(foto, delante, *numeros, **op), (0, 0))
    d = ImageDraw.Draw(im)
    logo = Image.open(MARCA / "logo/logo_blanco_fondo_oscuro.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())

    def texto(txt, x, y, tam, estilo="Black", color="white", ancla="ls"):
        f = fuente(estilo, tam)
        partes = [(p.strip("*"), ORO if p.startswith("*") else color) for p in re.split(r"(\*[^*]+\*)", txt) if p]
        if ancla == "rs":
            x -= sum(d.textlength(p, font=f) for p, _ in partes)
        for p, c in partes:
            d.text((x, y), p, font=f, fill=c, anchor="ls")
            x += d.textlength(p, font=f)
        return x

    def titulo(x, y, tam, maximo):
        tam = min(texto_max(d, t, tam, maximo) for t in tema["titulo"])
        texto(tema["titulo"][0], x, y, tam)
        texto(tema["titulo"][1], x, y + tam * 1.04, tam)

    def pegar_logo(derecha, centro, alto):
        chico = logo.resize((round(logo.width * alto / logo.height), alto), Image.Resampling.LANCZOS)
        im.paste(chico, (derecha - chico.width, centro - alto // 2), chico)

    pct, off = campana["oferta"].split()
    producto = campana["producto"].rsplit(" de ", 1)

    def oferta(x, y, tam):
        texto(off, texto(pct, x, y, tam, color=AZUL) + tam * .13, y, tam * .53, color=AZUL)

    if "extra" in tema:  # plantilla HSM con descuento adicional
        d.rectangle((w - 640, corte, w, h), fill=ORO)
        fin = texto(f"+{tema['extra']}%", w - 606, corte + 132, 142, color=AZUL)
        texto("EXTRA", fin + 16, corte + 132, 54, color=AZUL)
        texto(f"sobre tu {pct} {off} ya aplicado", w - 602, corte + 196, 38, "SemiBold", AZUL)
        titulo(56, corte + 80, 66, 600)
        texto(tema["apoyo"], 58, corte + 200, 36, "SemiBold")
        pegar_logo(w - 680, corte + 72, 84)
    elif formato == "hsm":
        d.rectangle((w - 530, corte, w, h), fill=ORO)
        oferta(w - 490, corte + 134, 146)
        texto(campana["producto"], w - 488, corte + 194, 38, "SemiBold", AZUL)
        titulo(56, corte + 80, 68, 728)
        texto(tema["apoyo"], 58, corte + 200, 34, "SemiBold")
        pegar_logo(w - 570, corte + 72, 92)
    elif formato == "chat":
        d.rectangle((0, 892, w, h), fill=ORO)
        oferta(52, 1044, 170)
        texto(producto[0], w - 52, 980, 42, "SemiBold", AZUL, "rs")
        texto("de " + producto[1], w - 52, 1030, 42, "SemiBold", AZUL, "rs")
        titulo(54, corte + 88, 76, 704)
        pegar_logo(w - 48, corte + 100, 100)
    else:  # estados: arriba y abajo quedan libres para los botones de WhatsApp
        d.rectangle((0, 1446, w, 1646), fill=ORO)
        oferta(60, 1600, 176)
        texto(producto[0], w - 60, 1536, 43, "SemiBold", AZUL, "rs")
        texto("de " + producto[1], w - 60, 1587, 43, "SemiBold", AZUL, "rs")
        titulo(60, corte + 88, 76, 694)
        texto(tema["apoyo"], 62, corte + 228, 40, "SemiBold")
        pegar_logo(w - 56, corte + 84, 100)
    im.save(AQUI / f"piezas/vidrio/{tema['id']}-{formato}.jpg", quality=84, optimize=True, progressive=True)


if __name__ == "__main__":
    (AQUI / "piezas/vidrio").mkdir(parents=True, exist_ok=True)
    hsm = [{**p, "id": p["imagen"], "solo": ["hsm"]} for p in campana["plantillas"] if "titulo" in p]
    for tema in campana["temas"] + [por_destino(d) for d in campana["destinos"]] + hsm:
        if len(sys.argv) == 1 or tema["id"] in sys.argv[1:]:
            for formato in tema.get("solo", FORMATOS):
                pieza(tema, formato)
