"""Exporta las composiciones de la V03. Requiere PyMuPDF y Pillow.

Uso: python tools/extract_v03.py <maqueta.pdf> <reconstrucciones.pdf>
"""
import io
import json
import math
import re
import xml.etree.ElementTree as ET
import sys
from pathlib import Path

import fitz
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "img" / "v03"


# Las zonas cubren solo los trazos que vuelven a dibujarse como capas animadas.
MOTOS_LARA = [(1325, 432, 1462, 484)]
RECORTES_SECUENCIAS = {
    1: MOTOS_LARA,
    2: MOTOS_LARA,
    3: MOTOS_LARA + [(987, 296, 1142, 379), (1148, 391, 1247, 486)],
    4: MOTOS_LARA + [(987, 296, 1142, 379), (1148, 391, 1247, 486), (390, 372, 552, 440)],
    7: [],
    8: [(921, 796, 1148, 894), (617, 897, 757, 952)],
    9: [(919, 772, 1146, 870), (934, 880, 1071, 958), (1780, 653, 1935, 784)],
    10: [(919, 772, 1146, 870), (1780, 653, 1935, 784)],
    11: [(974, 284, 1007, 325)],
    14: [(728, 563, 1064, 727)],
    15: [(728, 563, 1064, 727), (835, 403, 1165, 717)],
    16: [(253, 638, 740, 971)],
    17: [(600, 356, 1125, 684)],
    19: [(906, 646, 1143, 807), (894, 590, 1145, 829)],
}


def separar_capas(pagina, rectangulos, *, texto=False, tocar=False, grafica=True):
    for rect in rectangulos:
        pagina.add_redact_annot(rect, fill=False, cross_out=False)
    if rectangulos:
        pagina.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=(fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED if tocar
                      else fitz.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED) if grafica else 0,
            text=fitz.PDF_REDACT_TEXT_REMOVE if texto else fitz.PDF_REDACT_TEXT_NONE,
        )


CENTROS_EXPLOSIONES = {
    15: (997, 556, 1003, 562),
    17: (956, 523, 962, 529),
    19: (1016, 706, 1022, 712),
}


def exportar_secuencia(documento, numero):
    pagina = documento[numero - 1]
    # El recorte del avión toca la insignia del cuadro 2; se conserva su forma.
    insignia = pagina.get_pixmap(clip=fitz.Rect(1046, 407, 1096, 466)) if numero == 17 else None
    if numero == 14:
        detalle = [d for d in pagina.get_drawings() if 58 <= d["seqno"] <= 82]
        exportar_trazos(detalle, "detalle-espectador", (958, 435, 332, 226))
        quitar_trazos(pagina, detalle)
    if numero == 19:
        for indice, rect in enumerate([(1110, 656, 1432, 714), (572, 684, 895, 743)], 1):
            guardar_pixmap(pagina.get_pixmap(clip=fitz.Rect(rect)), f"das-cartel-{indice}")
        separar_capas(pagina, [(1108, 654, 1433, 715), (571, 682, 896, 744)], texto=True)
    separar_capas(pagina, RECORTES_SECUENCIAS.get(numero, ()))
    if numero in CENTROS_EXPLOSIONES:
        separar_capas(pagina, [CENTROS_EXPLOSIONES[numero]], tocar=True)
    pixmap = pagina.get_pixmap(alpha=False)
    imagen = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
    if insignia:
        imagen.paste(Image.frombytes("RGB", (insignia.width, insignia.height), insignia.samples), (1046, 407))
    if numero == 7:
        zona = fitz.Rect(976, 623, 1204, 717)
        limpio = documento[5].get_pixmap(clip=zona, alpha=False)
        imagen.paste(Image.frombytes("RGB", (limpio.width, limpio.height), limpio.samples), (976, 623))
    if numero == 13:
        # Los actores conservan la misma posición del fotograma anterior.
        zona = fitz.Rect(784, 345, 1084, 540)
        limpio = documento[11].get_pixmap(clip=zona, alpha=False)
        imagen.paste(Image.frombytes("RGB", (limpio.width, limpio.height), limpio.samples), (784, 345))
    imagen.save(OUTPUT / f"secuencia-{numero}.webp", quality=84, method=6)


def quitar_trazos(pagina, dibujos):
    separar_capas(pagina, [tuple(d["rect"] + (-3, -3, 3, 3)) for d in dibujos])


def trazado(dibujo):
    partes = []
    fin = None
    for tipo, *puntos in dibujo["items"]:
        if tipo == "re":
            r = puntos[0]
            partes.append(f"M{r.x0},{r.y0}H{r.x1}V{r.y1}H{r.x0}Z")
            fin = None
            continue
        if tipo == "qu":
            q = puntos[0]
            partes.append("M" + "L".join(f"{p.x},{p.y}" for p in (q.ul, q.ur, q.lr, q.ll)) + "Z")
            fin = None
            continue
        if tipo not in ("l", "c"):
            continue
        if puntos[0] != fin:
            partes.append(f"M{puntos[0].x},{puntos[0].y}")
        partes.append(("L" if tipo == "l" else "C") + " ".join(f"{p.x},{p.y}" for p in puntos[1:]))
        fin = puntos[-1]
    if dibujo["closePath"]:
        partes.append("Z")
    def color(rgb):
        return "#" + "".join(f"{round(c * 255):02x}" for c in rgb) if rgb else "none"
    return (f'<path d="{" ".join(partes)}" fill="{color(dibujo["fill"])}" '
            f'fill-opacity="{dibujo["fill_opacity"] or 0}" stroke="{color(dibujo["color"])}" '
            f'stroke-opacity="{dibujo["stroke_opacity"] or 0}" stroke-width="{dibujo["width"] or 0}"/>')


def exportar_trazos(dibujos, nombre, vista):
    interior = "".join(trazado(d) for d in dibujos)
    (OUTPUT / f"{nombre}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, vista))}">{interior}</svg>',
        encoding="utf-8")


ANOTACIONES = {
    20: [[478, 479, 486], [480, 481, 489], [482, 483, 492], [484, 485, 495]],
    22: [[788, 813, 793], [789, 814, 796], [790, 815, 799], [791, 812, 805, 806], [792, 816, 802]],
    27: [[545, 551], [546, 547, 548]],
}


def quitar_anotaciones_originales(pagina, dibujos):
    """Silencia los operadores de pintura de las guías y cajas del PDF."""
    documento = pagina.parent
    numero = rb"-?[0-9]+(?:\.[0-9]+)?"
    trasladados = re.compile(rb"(?m)^q 1 0 0 1 (" + numero + rb") (" + numero
                            + rb") cm\s*\n((?:[^\n]+\n)*?)([Sf])\nQ")
    rectangulos = re.compile(rb"(?m)^(" + rb") (".join([numero] * 4) + rb") re\s*\n([SfB])\n")
    for xref in pagina.get_contents():
        contenido = documento.xref_stream(xref)
        posiciones = []
        for dibujo in dibujos:
            tipo, inicio, *_ = dibujo["items"][0]
            if tipo == "re":
                coords = (inicio.x0, 1080 - inicio.y1, inicio.width, inicio.height)
                candidatos, operador = rectangulos, 5
            else:
                if tipo == "qu":
                    inicio = inicio.ul
                coords = (inicio.x, 1080 - inicio.y)
                candidatos, operador = trasladados, 4
            for candidato in candidatos.finditer(contenido):
                if any(abs(float(candidato[j + 1]) - valor) > .002 for j, valor in enumerate(coords)):
                    continue
                if operador == 4 and candidato[operador].decode() != dibujo["type"].replace("s", "S"):
                    continue
                posiciones.append(candidato.start(operador))
        contenido = bytearray(contenido)
        for posicion in posiciones:
            contenido[posicion] = ord("n")
        if pagina.number == 26:
            # El círculo de la fuga está en un formulario de transparencia.
            contenido = contenido.replace(b"0 TL/Fm0 Do", b"0 TL", 1)
        documento.update_stream(xref, bytes(contenido))


def separar_anotaciones(pagina, numero, capas, dibujos):
    grupos = ANOTACIONES[numero]
    capas["anotaciones"][numero] = []
    for indice, grupo in enumerate(grupos):
        capa = [dibujos[n] for n in grupo if n in dibujos]
        if numero == 27 and indice == 0:
            capa = [dict(dibujo, fill_opacity=.2) if dibujo["seqno"] == 551 else dibujo for dibujo in capa]
        exportar_trazos(capa, f"anotacion-{numero}-{indice}", (0, 0, 1920, 1080))
        cajas = [tuple(d["rect"]) for d in capa if d["fill"] and d["rect"].width > 60
                 and all(.85 < canal < .90 for canal in d["fill"])]
        capas["anotaciones"][numero].append(cajas)



PUNTOS_UBICACION = [(356, 463), (415, 450), (420, 556), (359, 556), (496, 556),
                    (511, 456), (593, 454), (456, 431), (592, 541), (598, 590),
                    (539, 595), (533, 531)]
GRAFICOS = {
    38: [("version-1", (750, 263, 1185, 501)),
         ("version-2", (750, 554, 1185, 730)),
         ("version-3", (750, 777, 1185, 970))],
    39: [("total-operativo", (158, 563, 480, 703)),
         ("linea-cierre", (538, 937, 1320, 945)),
         ("barra-1", (958, 443, 1647, 522)),
         ("barra-2", (958, 579, 1140, 657)),
         ("barra-3", (958, 697, 1064, 776))],
}


PAGINAS_FECHAS = (33, 34, 35, 37)


def corregir_fecha(pagina):
    for bloque in pagina.get_text("dict")["blocks"]:
        for linea in bloque.get("lines", ()):
            for fragmento in linea["spans"]:
                texto = fragmento["text"]
                if not texto.endswith("diciembre 1992"):
                    continue
                x1, y1, x2, y2 = fragmento["bbox"]
                separar_capas(pagina, [(x1 - 1, y1 - 1, x2 + 1, y2 + 1)], texto=True)
                return [texto.replace("1992", "1993"), round(x1, 2), round(y1, 2)]
    raise ValueError(f"No se encontró la fecha de diciembre en la página {pagina.number + 1}")


def imagen_pixmap(pixmap):
    return Image.open(io.BytesIO(pixmap.pil_tobytes(format="PNG", unmultiply=bool(pixmap.alpha))))


def guardar_pixmap(pixmap, nombre):
    imagen_pixmap(pixmap).save(OUTPUT / f"{nombre}.webp", quality=84)


def extraer_textos(pagina):
    resultado = []
    for bloque in pagina.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]:
        for linea in bloque["lines"]:
            angulo = math.degrees(math.atan2(linea["dir"][1], linea["dir"][0]))
            for tramo in linea["spans"]:
                if not tramo["text"].strip():
                    continue
                x, y = tramo["origin"]
                resultado.append([tramo["text"], round(x, 2), round(y, 2),
                                  round(tramo["size"], 2), tramo["font"],
                                  f'#{tramo["color"]:06x}', round(angulo, 2)])
    separar_capas(pagina, [pagina.rect], texto=True, grafica=False)
    return resultado


def separar_grafico(pagina):
    # Los sectores están en dos colores. La leyenda queda fuera del área de datos.
    ET.register_namespace('', 'http://www.w3.org/2000/svg')
    ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
    arbol = ET.fromstring(pagina.get_svg_image(text_as_path=False))
    sectores = []
    for padre in arbol.iter():
        for nodo in list(padre):
            if nodo.tag.endswith('}path') and nodo.get('fill') in ('#ff1d13', '#4f575c'):
                if padre is arbol or nodo.get('d', '').count('C') < 1:
                    continue
                # La leyenda se dibuja junto a su texto, alrededor de x=970.
                matriz = nodo.get('transform', '').removeprefix('matrix(').removesuffix(')').split(',')
                if len(matriz) != 6 or float(matriz[4]) < 1090:
                    continue
                sectores.append(dict(nodo.attrib))
                padre.remove(nodo)
    separar_capas(pagina, [(1040, 180, 1900, 1050)])
    guardar_pixmap(pagina.get_pixmap(alpha=True), "relato-14")
    return sectores


GRUPOS_VISUALES = {
    23: [(x, 497, x + 315, 876) for x in (120, 460, 801, 1143, 1484)],
    29: [(280, y, 1660, y + 141) for y in (416, 563, 710, 857)],
}


def guardar_grupos(pagina, numero, capas):
    imagen = imagen_pixmap(pagina.get_pixmap(alpha=True))
    for indice, rect in enumerate(GRUPOS_VISUALES[numero]):
        nombre = f"grupo-{numero}-{indice}"
        if numero == 29:
            x, y, x2, y2 = rect
            for parte, area in [("retrato", (x, y, 690, y2)), ("flecha", (690, y, x2, y2))]:
                nombre_parte = f"{parte}-29-{indice}"
                imagen.crop(area).save(OUTPUT / f"{nombre_parte}.webp", quality=88)
                capas["graficos"].setdefault(numero, []).append([nombre_parte, area])
        else:
            imagen.crop(rect).save(OUTPUT / f"{nombre}.webp", quality=88)
            capas["graficos"].setdefault(numero, []).append([nombre, rect])
        imagen.paste((0, 0, 0, 0), rect)
    imagen.save(OUTPUT / f"relato-{numero}.webp", quality=88)


def separar_timeline(pagina, numero, capas):
    if numero not in (4, 5, 8, 9, 10, 11, 12, 13, 15, 16, 17, 24, 25, 26, 33, 34, 35, 37):
        return
    elementos = []
    for dibujo in pagina.get_drawings():
        rect = dibujo["rect"]
        color = dibujo["fill"] or dibujo["color"]
        if not color or not (color[0] > .6 and color[1] < .25 and color[2] < .25):
            continue
        x0, y0, x1, y1 = tuple(rect)
        if 1050 < x0 < 1070 and rect.width < 1 and rect.height > 500:
            elementos.append(["linea", x0, y0, x1, y1])
        elif 1050 < x0 < 1060 and 15 < rect.width < 17 and abs(rect.width - rect.height) < .1:
            elementos.append(["punto", x0, y0, x1, y1])
    separar_capas(pagina, [(x0 - 3, y0 - 3, x1 + 3, y1 + 3)
                          for _, x0, y0, x1, y1 in elementos])
    # Los tramos que llegan desde fuera de la página solo se conservan
    # cuando terminan en un punto de esta composición.
    puntos = [(x0 + x1, y0, y1) for tipo, x0, y0, x1, y1 in elementos if tipo == "punto"]
    capas["timeline"][numero] = [
        tramo for tramo in elementos
        if tramo[0] != "linea" or tramo[2] >= 0
        or any(abs(x - 2 * tramo[1]) < 2 and y0 <= tramo[4] <= y1 for x, y0, y1 in puntos)
    ]


def exportar_etiquetas_grafico(pagina):
    SVG = "{http://www.w3.org/2000/svg}"
    HREF = "{http://www.w3.org/1999/xlink}href"
    ET.register_namespace("", SVG[1:-1])
    ET.register_namespace("xlink", HREF[1:].split("}")[0])
    original = ET.fromstring(pagina.get_svg_image(text_as_path=True))
    salida = ET.Element(SVG + "svg", {"viewBox": "0 0 1920 1080"})
    usos = []
    for nodo in original.iter(SVG + "use"):
        referencia = nodo.get(HREF, "")
        if not referencia.startswith("#font_"):
            continue
        matriz = nodo.get("transform", "").removeprefix("matrix(").removesuffix(")").split(",")
        if len(matriz) == 6 and float(matriz[4]) >= 990:
            usos.append(nodo)
    ids = {n.get(HREF)[1:] for n in usos}
    definiciones = ET.SubElement(salida, SVG + "defs")
    definiciones.extend(n for n in original[0] if n.get("id") in ids)
    salida.extend(usos)
    ET.ElementTree(salida).write(OUTPUT / "etiquetas-grafico.svg", encoding="utf-8")


def exportar_mapa_catedral(pagina, capas):
    ruta = next(d for d in pagina.get_drawings()
                if d["width"] == 4 and len(d["items"]) > 500)
    capas["rutaCatedral"] = trazado(ruta).replace(
        "<path ", '<path data-g="ruta-catedral" pathLength="1" '
        'stroke-linecap="round" stroke-linejoin="round" ', 1)
    # Quita solo la operación de pintura de la ruta, conservando las calles
    # y ambos carteles en la imagen de fondo.
    documento = pagina.parent
    for xref in pagina.get_contents():
        contenido = documento.xref_stream(xref)
        marcador = contenido.find(b"\n4 w ")
        if marcador < 0:
            continue
        fin = contenido.index(b"\nS\n", marcador)
        documento.update_stream(xref, contenido[:fin] + b"\nn\n" + contenido[fin + 3:])
        break
    else:
        raise ValueError("No se encontró el trazo del recorrido de La Catedral")
    guardar_pixmap(pagina.get_pixmap(matrix=fitz.Matrix(2, 2),
                  clip=fitz.Rect(984, 288, 1815, 903)), "mapa-catedral")


def exportar_paginas(documento, prefijo, capas, trazos_originales=None):
    textos = {}
    for numero, pagina in enumerate(documento, 1):
        textos[numero] = " ".join(pagina.get_text().split())
        if prefijo == "secuencia":
            exportar_secuencia(documento, numero)
            continue
        else:
            graficos = GRAFICOS.get(numero, ())
            for nombre, rect in graficos:
                guardar_pixmap(pagina.get_pixmap(clip=fitz.Rect(rect), alpha=True), nombre)
            separar_capas(pagina, [rect for _, rect in graficos], texto=numero == 38)
            if numero == 34:
                separar_capas(pagina, [(x - 2, y - 2, x + 22, y + 22) for x, y in PUNTOS_UBICACION])
        if numero == 1:
            separar_capas(pagina, [(104, 477, 980, 599)])
        if numero == 14:
            exportar_etiquetas_grafico(pagina)
        if numero == 15:
            separar_capas(pagina, [(900, 246, 1276, 465)])
        if numero == 19:
            exportar_mapa_catedral(pagina, capas)
        separar_timeline(pagina, numero, capas)
        capas["textos"][numero] = extraer_textos(pagina)
        placas = [tuple(d["rect"]) for d in pagina.get_drawings()
                  if d["fill"] and max(d["fill"]) < .03
                  and 270 < d["rect"].width < 1750 and 89 < d["rect"].height < 104
                  and any(size >= 60 and color == '#ffffff'
                          and d["rect"].contains(fitz.Point(x, y))
                          for _, x, y, size, _, color, _ in capas["textos"][numero])]
        capas["placas"][numero] = placas
        separar_capas(pagina, [(x - .5, y - .5, x2 + .5, y2 + .5) for x, y, x2, y2 in placas])
        if numero in ANOTACIONES:
            separar_anotaciones(pagina, numero, capas, trazos_originales[numero])
        if numero in (33, 34):
            imagen = imagen_pixmap(pagina.get_pixmap(alpha=True))
            imagen.paste((0, 0, 0, 0), (0, 310, 830, 900))
            imagen.save(OUTPUT / f"relato-{numero}.webp", quality=88)
        elif numero == 14:
            capas["sectores"] = separar_grafico(pagina)
        elif numero in GRUPOS_VISUALES:
            guardar_grupos(pagina, numero, capas)
        else:
            guardar_pixmap(pagina.get_pixmap(alpha=True), f"{prefijo}-{numero}")
    return textos


def exportar_imagen(documento, pagina, ancho, alto, nombre):
    fuente = next(imagen for imagen in pagina.get_images(full=True) if imagen[2:4] == (ancho, alto) and imagen[1])
    xref, mascara = fuente[:2]
    rect = list(pagina.get_image_rects(xref)[0])
    pixmap = fitz.Pixmap(fitz.Pixmap(documento, xref), fitz.Pixmap(documento, mascara))
    Image.frombytes("RGBA", (pixmap.width, pixmap.height), pixmap.samples).save(
        OUTPUT / f"{nombre}.webp", quality=88, method=6
    )
    pagina.delete_image(xref)
    return rect


def exportar_portada(documento):
    portada = documento[0]
    introduccion = documento[1]
    recorte = next(
        fuente for fuente in portada.get_images(full=True)
        if fuente[2:4] == (1024, 1536) and fuente[1]
        and fuente[0] in {imagen[0] for imagen in introduccion.get_images()}
    )
    xref, mascara = recorte[:2]
    posiciones = [
        list(pagina.get_image_rects(xref)[0])
        for pagina in (portada, introduccion)
    ]
    pixmap = fitz.Pixmap(fitz.Pixmap(documento, xref), fitz.Pixmap(documento, mascara))
    Image.frombytes("RGBA", (pixmap.width, pixmap.height), pixmap.samples).save(
        OUTPUT / "escobar-portada.webp", quality=88, method=6
    )
    portada.delete_image(xref)
    return posiciones


def exportar_camion(pagina):
    dibujos = [d for d in pagina.get_drawings() if 41 <= d["seqno"] <= 57]
    formas = []
    for dibujo in dibujos:
        ruta = []
        anterior = None
        for tipo, inicio, *puntos in dibujo["items"]:
            if inicio != anterior:
                if ruta:
                    ruta.append("Z")
                ruta.append(f"M{inicio.x:.3f} {inicio.y:.3f}")
            coordenadas = " ".join(f"{p.x:.3f} {p.y:.3f}" for p in puntos)
            ruta.append(("C" if tipo == "c" else "L") + coordenadas)
            anterior = puntos[-1]
        color = "#" + "".join(f"{round(c * 255):02x}" for c in dibujo["fill"])
        regla = "evenodd" if dibujo["even_odd"] else "nonzero"
        formas.append(f'<path d="{" ".join(ruta)} Z" fill="{color}" fill-rule="{regla}"/>')
    (ROOT / "public" / "svg" / "espectador-camion-v03.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="732 565 326 161">' +
        "".join(formas) + "</svg>\n", encoding="utf-8"
    )


# Las guías del PDF están ordenadas por columna. Este orden sigue las piezas
# de arriba hacia abajo, igual que PIEZAS en el relato.
ORDEN_GUIAS_RADIO = (7, 9, 11, 13, 29, 15, 21, 17, 31, 19, 33, 23, 25, 35, 27)


def separar_guias_radio(pagina):
    dibujos = {d["seqno"]: d for d in pagina.get_drawings()}
    guias = [[dibujos[numero], dibujos[numero + 1]] for numero in ORDEN_GUIAS_RADIO]
    quitar_anotaciones_originales(pagina, [dibujo for guia in guias for dibujo in guia])
    return ["".join(trazado(dibujo) for dibujo in guia) for guia in guias]


def separar_fondo(documento):
    fondo = b"0 1080 1920 -1080 re\nf"
    texturas = {}
    for pagina in documento:
        for xref, _, ancho, alto, *_ in pagina.get_images(full=True):
            if (ancho, alto) in {(1672, 941), (3000, 1690)}:
                texturas.setdefault(xref, pagina.number)
        for xref in pagina.get_contents():
            contenido = documento.xref_stream(xref)
            if fondo in contenido[:100]:
                documento.update_stream(xref, contenido.replace(fondo, fondo[:-1] + b"n", 1))
    for xref, numero in texturas.items():
        documento[numero].delete_image(xref)


# Las composiciones comparten las fotos de apertura. Lo que cambia entre
# páginas queda en su propia capa para que conserve sus transiciones.
PORTADAS_COMPARTIDAS = ((3, 4, 5), tuple(range(6, 14)), (15, 16, 17), (24, 25))


def separar_portadas_compartidas():
    portadas = {}
    for paginas in PORTADAS_COMPARTIDAS:
        rutas = [OUTPUT / f"relato-{n}.webp" for n in paginas]
        imagenes = []
        for ruta in rutas:
            with Image.open(ruta) as imagen:
                imagenes.append(imagen.convert("RGBA"))
        base = imagenes[0]
        diferencias = Image.new("L", base.size)
        for imagen in imagenes[1:]:
            for canal in ImageChops.difference(base, imagen).split():
                diferencias = ImageChops.lighter(diferencias, canal)
        variable = diferencias.point(lambda valor: 255 if valor else 0)
        fija = ImageChops.invert(variable)
        vacia = Image.new("RGBA", base.size)
        nombre = f"portada-{paginas[0]}"
        Image.composite(base, vacia, fija).save(OUTPUT / f"{nombre}.webp", lossless=True)
        for pagina, ruta, imagen in zip(paginas, rutas, imagenes):
            Image.composite(imagen, vacia, variable).save(ruta, lossless=True)
            portadas[pagina] = nombre
    return portadas


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with fitz.open(sys.argv[1]) as maqueta, fitz.open(sys.argv[2]) as secuencias:
        trazos_originales = {n: {d["seqno"]: d for d in maqueta[n - 1].get_drawings()} for n in ANOTACIONES}
        for n, grupos in ANOTACIONES.items():
            quitar_anotaciones_originales(maqueta[n - 1],
                [trazos_originales[n][i] for grupo in grupos for i in grupo if i in trazos_originales[n]])
        guias_radio = separar_guias_radio(maqueta[35])
        separar_fondo(maqueta)
        pagina = maqueta[19]
        xref = next(i[0] for i in pagina.get_images() if i[2:4] == (1536, 907))
        with Image.open(io.BytesIO(maqueta.extract_image(xref)["image"])) as paisaje:
            paisaje.save(OUTPUT / "paisaje-catedral.webp", quality=88)
        pagina.delete_image(xref)
        exportar_camion(secuencias[13])
        portada = exportar_portada(maqueta)
        radio = exportar_imagen(maqueta, maqueta[35], 1009, 1402, "radio")
        hotel = {
            31: exportar_imagen(maqueta, maqueta[30], 1024, 696, "hotel-fachada"),
            32: exportar_imagen(maqueta, maqueta[31], 1024, 1536, "hotel-interior"),
        }
        separar_capas(maqueta[31], [(931, 572, 1238, 707)])
        tarjetas_radio = [tuple(d["rect"]) for d in maqueta[35].get_drawings()
                          if d["fill"] and .85 < d["fill"][0] < .88
                          and 85 < d["rect"].width < 200 and 35 < d["rect"].height < 38]
        separar_capas(maqueta[35], [(x - 1, y - 1, x2 + 1, y2 + 1)
                                    for x, y, x2, y2 in tarjetas_radio])
        fechas = {numero: corregir_fecha(maqueta[numero - 1]) for numero in PAGINAS_FECHAS}
        capas = {"textos": {}, "placas": {}, "timeline": {}, "graficos": dict(GRAFICOS), "anotaciones": {}}
        datos = {
            "portada": portada,
            "radio": radio,
            "tarjetasRadio": tarjetas_radio,
            "guiasRadio": guias_radio,
            "hotel": hotel,
            "fechas": fechas,
            "puntos": PUNTOS_UBICACION,
            "relato": exportar_paginas(maqueta, "relato", capas, trazos_originales),
            "secuencias": exportar_paginas(secuencias, "secuencia", capas),
        }
    datos.update(capas)
    datos["portadasCompartidas"] = separar_portadas_compartidas()
    for numero, (fecha, _, _) in fechas.items():
        datos["relato"][numero] += f" {fecha}"
    (ROOT / "src" / "data" / "v03.json").write_text(
        json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
