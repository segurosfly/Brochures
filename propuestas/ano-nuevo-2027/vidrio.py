"""Diseño alternativo «2027 de vidrio»: la foto manda y el 2027 se ve como un vidrio grueso puesto encima.

Uso: python3 vidrio.py                 (todas: 10 temas + 18 destinos, tres formatos → piezas/vidrio/)
     python3 vidrio.py destino-us vuelo   (solo esas)
Necesita numpy y scipy (pip install scipy). Pedido de Wilker del 30/12/2026.

No es una transparencia: cada número desvía la foto como una lente (aumento + refracción en el borde), con brillo arriba
a la izquierda y sombra. El texto va siempre sobre color sólido, nunca sobre la foto. Si hay personas, los números se
corren para no tapar caras. Textos y oferta salen de campana.json; el resto del estilo, de generar.py.
"""
import re
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from generar import AQUI, AZUL, FORMATOS, MARCA, ORO, campana, fuente, por_destino, texto_max

RAIZ = AQUI.parents[2]
BANCO = RAIZ / "SegurosFly-AI-System/05_CONTENT/banco_fotos"
D, H, V, P = BANCO / "destinos", BANCO / "horizontales", BANCO / "verticales", RAIZ / "partners-segurosfly/public/fondos"
PARIS, NY, FUJI = V / "europe-paris-segurosfly-vertical.jpg", H / "new-york-wide-segurosfly.jpg", D / "jp.jpg"
PAREJA, VIAJERA, MAPA = V / "pareja_roadtrip_montana.jpg", V / "woman-travel-vertical-segurosfly.jpg", V / "adultos_mayores_mapa_ciudad.jpg"
CELULAR, MOCHILA, FAMILIA = V / "hero-couple-segurosfly-principal-vertical.jpg", V / "mujer_aeropuerto_celular.jpg", V / "slide-1-vertical.jpg"
ZERMATT, ALA, NIEBLA = V / "turista_zermatt_suiza.jpg", V / "viajera_destino_vertical.jpg", dict(luz=.72)

# Por formato (o «*» para los demás): foto, centro x, centro y, acercamiento, y opciones:
#   numeros=(x, arriba, ancho) del 2027 · luz<1 aclara la foto · velo = cuánto blanquea el vidrio (más = se lee mejor)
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
    "general": {"*": (ALA, .5, .40, 1)},
    "mexico": {"hsm": (H / "slide2-segurosfly.jpg", .40, .42, 1.3, dict(numeros=(56, 140, 800))), "chat": (VIAJERA, .5, .45, 1), "estado": (VIAJERA, .5, .45, 1)},
    "recuperacion": {"hsm": (H / "hero-couple-segurosfly-principal.jpg", .5, .36, 1, dict(numeros=(56, 130, 760))), "chat": (PAREJA, .5, .36, 1), "estado": (PAREJA, .5, .37, 1)},
    "pendiente": {"*": (D / "pe.jpg", .5, .5, 1), "op": dict(luz=.62)},
    "vuelo": {"hsm": (H / "adultosmayores-viajeros-segurosfly.jpg", .40, .52, 1.2, dict(numeros=(56, 120, 760))), "chat": (MAPA, .5, .51, 1), "estado": (MAPA, .5, .5, 1)},
    "europa": {"hsm": (PARIS, .5, .47, 1), "*": (PARIS, .5, .45, 1)},
    "argentina": {"hsm": (D / "ar.jpg", .5, .46, 1), "chat": (D / "ar.jpg", .5, .52, 1), "estado": (D / "ar.jpg", .5, .6, 1), "op": NIEBLA},
    "esim": {"hsm": (H / "traveler-hero-segurosfly.jpg", .5, .5, 1, dict(numeros=(56, 130, 830))), "chat": (CELULAR, .5, .405, 1), "estado": (CELULAR, .5, .35, 1)},
    "tech": {"hsm": (H / "hero-nomada-segurosfly.jpg", .5, .48, 1, dict(numeros=(56, 130, 800))), "*": (MOCHILA, .5, .5, 1)},
    "juntos": {"hsm": (H / "slide1-segurosfly-v2.jpg", .5, .45, 1, dict(numeros=(56, 130, 760))), "chat": (FAMILIA, .5, .30, 1), "estado": (FAMILIA, .5, .2, 1)},
}
ALTO_FOTO = {"hsm": 607, "chat": 690, "estado": 1190}
NUMEROS = {"hsm": (68, 84, 1464), "chat": (54, 86, 972), "estado": (54, 300, 972)}


def encuadre(ruta, w, h, cx, cy, zoom, luz=1):
    im = Image.open(ruta).convert("RGB")
    e = max(w / im.width, h / im.height) * zoom
    cw, ch = min(w / e, im.width), min(h / e, im.height)
    x, y = max(min(im.width * cx - cw / 2, im.width - cw), 0), max(min(im.height * cy - ch / 2, im.height - ch), 0)
    im = im.resize((w, h), Image.Resampling.LANCZOS, box=(x, y, x + cw, y + ch))
    return im if luz == 1 else im.point([min(255, round(255 * (i / 255) ** luz)) for i in range(256)] * 3)


def vidrio(foto, x, base, tam, texto="2027", fuera=.88, velo=.28, lupa=1.10):
    """La foto vista a través de los números. `fuera` baja un poco la foto de alrededor para que el vidrio resalte."""
    s, margen = 2, 60  # se calcula al doble y solo alrededor de los números
    l, a, r, b = fuente("Black", tam).getbbox(texto, anchor="ls")
    x0, y0 = max(0, round(x + l) - margen), max(0, round(base + a) - margen)
    x1, y1 = min(foto.width, round(x + r) + margen), min(foto.height, round(base + b) + margen)
    apagar = lambda c: c * fuera + np.array((18, 53, 80), "f4") / 255 * (1 - fuera) * .55
    img = lambda m: Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype("uint8"))
    caja = foto.crop((x0, y0, x1, y1)).resize(((x1 - x0) * s, (y1 - y0) * s), Image.Resampling.BICUBIC)
    f = np.asarray(caja, "f4") / 255
    alto, ancho = f.shape[:2]
    letra, masc = fuente("Black", tam * s), np.zeros((alto, ancho), "f4")
    yy, xx = np.mgrid[0:alto, 0:ancho].astype("f4")
    sx, sy, cursor = xx.copy(), yy.copy(), (x - x0) * s
    for c in texto:  # cada número es su propia lente
        capa = Image.new("L", (ancho, alto), 0)
        d = ImageDraw.Draw(capa)
        d.text((cursor, (base - y0) * s), c, font=letra, fill=255, anchor="ls")
        q, m = capa.getbbox(), np.asarray(capa, "f4") / 255
        np.maximum(masc, m, out=masc)
        mx, my = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2
        sx[m > 0], sy[m > 0] = mx + (xx[m > 0] - mx) / lupa, my + (yy[m > 0] - my) / lupa
        cursor += d.textlength(c, font=letra)
    dist = distance_transform_edt(masc > .5).astype("f4")
    bisel = tam * s * .055
    relieve = gaussian_filter(np.sqrt(1 - (1 - np.clip(dist / bisel, 0, 1)) ** 2), tam * s * .0055)
    gy, gx = np.gradient(relieve)
    n = np.hypot(gx, gy) * bisel
    tope = np.minimum(n, 1.6) / np.maximum(n, 1e-6) * bisel
    gx, gy = gx * tope, gy * tope
    g = np.stack([map_coordinates(f[..., i], [sy + gy * bisel * .92 * k, sx + gx * bisel * .92 * k], order=1, mode="reflect")
                  for i, k in enumerate((.94, 1, 1.06))], -1)
    g = g * (1 - velo) + velo
    luz = gx * .55 + gy * .83
    g *= (1 - .34 * np.clip(-luz, 0, None) / 1.6)[..., None]
    g += (1 - g) * (np.clip(luz / 1.6, 0, 1) ** 1.5 * .85)[..., None]
    g += (1 - g) * (np.exp(-((dist - 1.6 * s) / (1.5 * s)) ** 2) * (masc > .5) * .72)[..., None]
    sombra = gaussian_filter(np.roll(masc, (9 * s, 6 * s), (0, 1)), 13 * s) * .5
    fuera_ = apagar(f) * (1 - sombra)[..., None]
    final = img(apagar(np.asarray(foto, "f4") / 255))
    zona = img(fuera_ * (1 - masc[..., None]) + np.clip(g, 0, 1) * masc[..., None])
    final.paste(zona.resize((x1 - x0, y1 - y0), Image.Resampling.LANCZOS), (x0, y0))
    return final


def pieza(tema, formato):
    fotos = FOTOS[tema["id"]]
    ruta, cx, cy, zoom, *propias = fotos.get(formato) or fotos["*"]
    op = {**fotos.get("op", {}), **(propias[0] if propias else {})}
    (w, h), corte = FORMATOS[formato], ALTO_FOTO[formato]
    x, arriba, ancho = op.pop("numeros", NUMEROS[formato])
    l, a, r, _ = fuente("Black", 1000).getbbox("2027", anchor="ls")
    tam = ancho * 1000 / (r - l)
    im = Image.new("RGB", (w, h), AZUL)
    im.paste(vidrio(encuadre(ruta, w, corte, cx, cy, zoom, op.pop("luz", 1)), x - l * tam / 1000, arriba - a * tam / 1000, tam, **op), (0, 0))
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

    if formato == "hsm":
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
    for tema in campana["temas"] + [por_destino(d) for d in campana["destinos"]]:
        if len(sys.argv) == 1 or tema["id"] in sys.argv[1:]:
            for formato in FORMATOS:
                pieza(tema, formato)
