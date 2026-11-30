"""Exporta las composiciones de la V03. Requiere PyMuPDF y Pillow.

Uso: python tools/extract_v03.py <maqueta.pdf> <reconstrucciones.pdf>
"""
import io
import json
import math
import xml.etree.ElementTree as ET
import sys
from pathlib import Path

import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "img" / "v03"


# Las zonas cubren solo los trazos que vuelven a dibujarse como capas animadas.
MOTOS_LARA = [(1325, 432, 1462, 484)]
RECORTES_SECUENCIAS = {
    1: MOTOS_LARA,
    2: MOTOS_LARA,
    3: MOTOS_LARA + [(990, 300, 1134, 369), (1148, 391, 1247, 486)],
    4: MOTOS_LARA + [(990, 300, 1134, 369), (1148, 391, 1247, 486), (399, 384, 540, 427)],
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
    separar_capas(pagina, RECORTES_SECUENCIAS.get(numero, ()))
    if numero in CENTROS_EXPLOSIONES:
        separar_capas(pagina, [CENTROS_EXPLOSIONES[numero]], tocar=True)
    pixmap = pagina.get_pixmap(alpha=False)
    imagen = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
    if insignia:
        imagen.paste(Image.frombytes("RGB", (insignia.width, insignia.height), insignia.samples), (1046, 407))
    if numero == 14:
        zona = (958, 435, 1290, 661)
        original = imagen.crop(zona)
        original.save(OUTPUT / "detalle-espectador.webp", quality=88)
        # The original illustration is vector art drawn over the photograph.
        separar_capas(pagina, [zona])
        limpio = pagina.get_pixmap(clip=fitz.Rect(zona), alpha=False)
        imagen.paste(Image.frombytes("RGB", (limpio.width, limpio.height), limpio.samples), zona[:2])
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
        imagen.crop(rect).save(OUTPUT / f"{nombre}.webp", quality=88)
        imagen.paste((0, 0, 0, 0), rect)
        capas["graficos"].setdefault(numero, []).append([nombre, rect])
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


def exportar_paginas(documento, prefijo, capas):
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
            guardar_pixmap(pagina.get_pixmap(matrix=fitz.Matrix(2, 2),
                          clip=fitz.Rect(984, 288, 1815, 903)), "mapa-catedral")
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
        if numero == 14:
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


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with fitz.open(sys.argv[1]) as maqueta, fitz.open(sys.argv[2]) as secuencias:
        separar_fondo(maqueta)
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
        capas = {"textos": {}, "placas": {}, "timeline": {}, "graficos": dict(GRAFICOS)}
        datos = {
            "portada": portada,
            "radio": radio,
            "tarjetasRadio": tarjetas_radio,
            "hotel": hotel,
            "fechas": fechas,
            "puntos": PUNTOS_UBICACION,
            "relato": exportar_paginas(maqueta, "relato", capas),
            "secuencias": exportar_paginas(secuencias, "secuencia", capas),
        }
    datos.update(capas)
    for numero, (fecha, _, _) in fechas.items():
        datos["relato"][numero] += f" {fecha}"
    (ROOT / "src" / "data" / "v03.json").write_text(
        json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
