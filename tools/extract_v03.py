"""Exporta las composiciones de la V03. Requiere PyMuPDF y Pillow.

Uso: python tools/extract_v03.py <maqueta.pdf> <reconstrucciones.pdf>
"""
import json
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
    7: [(976, 623, 1204, 717)],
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


def separar_capas(pagina, rectangulos, *, texto=False, tocar=False):
    for rect in rectangulos:
        pagina.add_redact_annot(rect, fill=False, cross_out=False)
    if rectangulos:
        pagina.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=(fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED if tocar
                      else fitz.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED),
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
    14: [("consecuencias", (1095, 188, 1820, 855))],
    38: [("version-1", (750, 263, 1185, 501)),
         ("version-2", (750, 554, 1185, 730)),
         ("version-3", (750, 777, 1185, 970))],
    39: [("barra-1", (958, 443, 1647, 522)),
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


def guardar_pixmap(pixmap, nombre):
    Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples).save(
        OUTPUT / f"{nombre}.webp", quality=84, method=6
    )


def exportar_paginas(documento, prefijo):
    textos = {}
    for numero, pagina in enumerate(documento, 1):
        textos[numero] = " ".join(pagina.get_text().split())
        if prefijo == "secuencia":
            exportar_secuencia(documento, numero)
            continue
        else:
            graficos = GRAFICOS.get(numero, ())
            for nombre, rect in graficos:
                guardar_pixmap(pagina.get_pixmap(clip=fitz.Rect(rect)), nombre)
            separar_capas(pagina, [rect for _, rect in graficos], texto=numero == 38)
            if numero == 34:
                separar_capas(pagina, [(x - 2, y - 2, x + 22, y + 22) for x, y in PUNTOS_UBICACION])
        guardar_pixmap(pagina.get_pixmap(alpha=False), f"{prefijo}-{numero}")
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


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with fitz.open(sys.argv[1]) as maqueta, fitz.open(sys.argv[2]) as secuencias:
        portada = exportar_portada(maqueta)
        radio = exportar_imagen(maqueta, maqueta[35], 1009, 1402, "radio")
        hotel = {
            31: exportar_imagen(maqueta, maqueta[30], 1024, 696, "hotel-fachada"),
            32: exportar_imagen(maqueta, maqueta[31], 1024, 1536, "hotel-interior"),
        }
        fechas = {numero: corregir_fecha(maqueta[numero - 1]) for numero in PAGINAS_FECHAS}
        datos = {
            "portada": portada,
            "radio": radio,
            "hotel": hotel,
            "fechas": fechas,
            "puntos": PUNTOS_UBICACION,
            "graficos": GRAFICOS,
            "relato": exportar_paginas(maqueta, "relato"),
            "secuencias": exportar_paginas(secuencias, "secuencia"),
        }
    for numero, (fecha, _, _) in fechas.items():
        datos["relato"][numero] += f" {fecha}"
    (ROOT / "src" / "data" / "v03.json").write_text(
        json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
