"""Importa las tres mesas del diseño de Illustrator al lienzo web."""
import argparse
import base64
import hashlib
from io import BytesIO
from pathlib import Path
import re
import xml.etree.ElementTree as ET

from PIL import Image


SVG = "http://www.w3.org/2000/svg"
XLINK = "{http://www.w3.org/1999/xlink}href"
ET.register_namespace("", SVG)

# Índices de capa y objetos del SVG. Los duplicados ilustran el estado
# de una misma portada en páginas sucesivas de la maqueta.
PORTADAS = {
    1: [
        (2160, 4570, [4, 95, 96, 97, 98], [3, 30, 31, 32, 33, 86, 87, 88, 89]),
        (4570, 11050, [103, 104, 105, 106], [
            46, 47, 48, 49, 50, 52, 53, 54, 55, 56, 58, 60, 61, 62, 63, 64, 66, 67,
            68, 69, 70, 99, 100, 101, 102, 107, 108, 109, 110, 112, 113,
            114, 115, 73,
        ]),
    ],
    2: [
        (0, 3240, [24, 30, 31, 32, 33], [13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 34, 35, 37, 38, 39]),
        (3240, 4605, [12, 46, 47, 48, 49], []),
        (10366, 12831.69, [94, 95, 96, 97], [79, 80, 81, 82, 83, 85, 86, 87, 88]),
    ],
    3: [
        (0, 1806, [14, 15, 16, 17, 18], []),
        (1806, 2986, [25, 26, 27], []),
        (3655, 5200, [34, 35, 36, 37, 38], []),
        (9350, 11027, [67, 68, 75, 76], []),
        (12113, 14226, [5, 6, 78, 79, 80, 81], [82, 83, 84, 85, 86, 87]),
    ],
}

FOTOS_HITOS = {116: "lara", 72: "cano", 74: "galan", 75: "espectador", 76: "avianca", 78: "das"}

RECONSTRUCCIONES = {
    51: ("lara", "asesinato"),
    71: ("cano", "asesinato"),
    65: ("galan", "asesinato"),
    59: ("espectador", "atentado"),
    57: ("avianca", "atentado"),
    77: ("das", "atentado"),
}

# Cada hito usa la coordenada del punto de la línea de tiempo.
LINEAS_DE_TIEMPO = {
    1: [
        ([(3788, [35, 36, 37]), (4133, [39, 40])], [34, 121]),
        ([(7524, [51]), (8103, [71]), (8679, [65]), (9265, [59]),
          (9852, [57]), (10447, [77])], [51, 71, 117, 118, 119, 120]),
    ],
    2: [
        ([(1875, [20]), (2198, [36]), (2486, [40])], [20, 36, 40]),
        ([(12252, [84]), (12544, [78])], [84, 78]),
    ],
    3: [
        ([(8590, [55]), (8857, [58]), (10381, [73])], [55, 58, 73, 137]),
        ([(12817, [44])], [44]),
    ],
}


def marcar_lineas(numero, objetos):
    for indice, (hitos, trazos) in enumerate(LINEAS_DE_TIEMPO[numero], 1):
        clave = f"{numero}-{indice}"
        for y, grupo in hitos:
            for objeto in grupo:
                objetos[objeto].set("data-hito", f"{clave} {y}")
                clase_fecha = {1: "cls-25", 2: "cls-62", 3: "cls-69"}[numero]
                for nodo in objetos[objeto].iter():
                    if nodo.tag == f"{{{SVG}}}text" and nodo.get("class") == clase_fecha:
                        nodo.set("data-fecha-hito", "")
        for grupo in trazos:
            for nodo in objetos[grupo].iter():
                linea = nodo.get("x1") in ("1061.74", "1066.21")
                punto = nodo.get("d", "").startswith(("M1061.74,", "M1066.21,"))
                if linea or punto:
                    nodo.set("data-trazo", clave)


FUENTES = {
    "Amplitude-Bold, Amplitude": "var(--f-titulo); font-weight: 700",
    "Amplitude-Medium, Amplitude": "var(--f-titulo); font-weight: 500",
    "Amplitude-Regular, Amplitude": "var(--f-titulo); font-weight: 400",
    "Karmina-Bold, Karmina": "var(--f-serif); font-weight: 700",
    "Karmina-Regular, Karmina": "var(--f-serif); font-weight: 400",
    "KarminaSans, 'Karmina Sans'": "var(--f-sans); font-weight: 400",
    "KarminaSans-SemiBold, 'Karmina Sans'": "var(--f-sans); font-weight: 600",
    "KarminaSans-Italic, 'Karmina Sans'": "var(--f-sans); font-style: italic",
}


def exportar_imagen(referencia, destino, imagenes):
    tipo, datos = referencia.split(",", 1)
    contenido = base64.b64decode(datos)
    clave = hashlib.sha256(contenido).hexdigest()[:16]
    if clave in imagenes:
        return imagenes[clave]

    extension = tipo.removeprefix("data:image/").removesuffix(";base64")
    if extension == "png":
        with Image.open(BytesIO(contenido)) as imagen:
            salida = BytesIO()
            imagen.convert("RGBA").save(salida, format="WEBP", lossless=True, exact=True, method=4)
        if salida.tell() < len(contenido):
            extension, contenido = "webp", salida.getvalue()

    nombre = f"{clave}.{extension}"
    (destino / nombre).write_bytes(contenido)
    imagenes[clave] = nombre
    return nombre


def marcar_prision(objetos):
    objetos[1].set("data-paisaje-prision", "")
    for indice in (5, 6, 7, 8, 9, 11):
        objetos[indice].set("data-fotograma-prision", "")
    for indice in (10, 72, 99, *range(100, 105)):
        objetos[indice].set("data-interior-prision", "")
    objetos[70].set("data-giro-prision", "")
    objetos[8].set("data-zoom-prision", "")
    objetos[71].set("data-circulo-prision", "")
    for escena in (69, 9):
        objetos[escena].set("data-carteles-prision", "")
        carteles = ([0, 1, 8, 9, 10], [2, 3, 11, 12, 13],
                    [4, 5, 14, 15, 16, 17], [6, 7, 18, 19, 20, 21])
        for orden, piezas in enumerate(carteles):
            for pieza in piezas:
                objetos[escena][pieza].set("data-cartel", str(orden))

    reclusos = objetos[73]
    piezas = list(reclusos)
    for inicio in range(0, len(piezas), 6):
        ficha = ET.Element(f"{{{SVG}}}g", {"data-recluso": ""})
        for pieza in piezas[inicio:inicio + 6]:
            reclusos.remove(pieza)
            ficha.append(pieza)
        reclusos.append(ficha)


def marcar_tequendama(objetos):
    for orden, (trazo, cartel) in enumerate(((objetos[61], objetos[63]),
                                             (objetos[62], objetos[64]),
                                             tuple(objetos[136]))):
        trazo.set("data-linea-hotel", str(orden))
        cartel.set("data-cartel-hotel", str(orden))
    objetos[134].set("data-conector-hotel", "")
    objetos[135].set("data-zoom-hotel", "")
    objetos[136].set("data-detalle-hotel", "")
    for fragmento in objetos[136].iter(f"{{{SVG}}}tspan"):
        if fragmento.text == "La polícia intervino":
            fragmento.text = "La policía intervino"


def marcar_ubicacion(objetos):
    objetos[55].set("data-linea-ubicacion", "")
    for indice, fase in ((56, "base"), (57, "manzanas"), (59, "sitios"), (132, "exacta")):
        objetos[indice].set("data-plano-ubicacion", fase)


def marcar_versiones(objetos):
    objetos[88].set("data-barrido-titulo", "")
    for umbral, indices in (
        (13275, [88]), (13385, [89]), (13440, range(92, 96)),
        (13675, [90]), (13730, range(96, 98)),
        (13900, [91]), (13955, range(98, 101)),
    ):
        for indice in indices:
            objetos[indice].set("data-entrada-version", str(umbral))


def marcar_graficos_cierre(objetos):
    objetos[101].set("data-linea-cierre", "")
    for indice in (102, 103, 104):
        objetos[indice].set("data-total-operativo", "")
    for orden, (barra, valor) in enumerate(((130, 131), (114, 116), (115, 117))):
        objetos[barra].set("data-barra-operativo", str(orden))
        objetos[valor].set("data-valor-operativo", str(orden))


def marcar_titulos(numero, objetos):
    escenas = {
        1: [
            ([], [8, 9], [10]),
            ([15, 16], [], range(17, 29)),
            ([93], [91, 92], [94]),
            ([45], [42, 43, 44], [111]),
        ],
        2: [
            ([28], [25, 26, 27], [29]),
            ([44], [41, 42, 43], [45]),
            ([54], [51, 52, 53], []),
            ([77], [74, 75, 76], []),
            ([92], [89, 90, 91], [93]),
            ([], [98], []),
            ([], [99], []),
        ],
        3: [
            ([12], [9, 10, 11], [13]),
            ([23], [20, 21, 22], [24]),
            ([], [133], []),
            ([32], [29, 30, 31], [33]),
            ([48], [45, 46, 47], [49]),
            ([71], [69, 70], [72]),
            ([], [65], []),
            ([42], [39, 40, 41], [43]),
        ],
    }
    grupos = [[list(objetos[i] for i in etapa) for etapa in escena] for escena in escenas[numero]]
    if numero == 1:
        consecuencias = objetos[79]
        grupos.append([[consecuencias[3]], list(consecuencias)[:3], [consecuencias[4]]])
    for clave, grupo in enumerate(grupos):
        etapas = [etapa for etapa in grupo if etapa]
        for orden, etapa in enumerate(etapas):
            for nodo in etapa:
                nodo.set("data-titulo-entrada", f"{clave} {orden}")
                if etapa is grupo[1]:
                    nodo.set("data-barrido-titulo", "")


def marcar_grafico_consecuencias(objetos):
    grafico = objetos[79]
    leyenda = grafico[5]
    for texto in leyenda.findall(f"{{{SVG}}}text"):
        etiqueta = "".join(texto.itertext()).lower()
        texto.set("data-leyenda-consecuencias", "")
        for fragmento in list(texto):
            texto.remove(fragmento)
        ET.SubElement(texto, f"{{{SVG}}}tspan").text = etiqueta
    for nodo in list(grafico)[5:14]:
        nodo.set("data-eje-consecuencias", "")
    limites = [14, 27, 37, 49, 75, 95, len(grafico)]
    for orden, (inicio, fin) in enumerate(zip(limites, limites[1:])):
        for nodo in list(grafico)[inicio:inicio + 2]:
            nodo.set("data-sector-consecuencias", str(orden))
        for nodo in list(grafico)[inicio + 2:fin]:
            nodo.set("data-rotulo-consecuencias", str(orden))


def marcar_fuga(objetos):
    objetos[7].set("data-escena-fuga", "")
    objetos[8].set("data-circulo-fuga", "")


def marcar_grafico_busqueda(grafico):
    piezas = list(grafico)
    etapas = ([0, 6, 7, 8, 17, 18, 19, 20], range(9, 17), range(1, 6))
    for etapa, indices in enumerate(etapas):
        grupo = ET.SubElement(grafico, f"{{{SVG}}}g", {"data-titulo-entrada": f"20 {etapa}"})
        if etapa == 1:
            grupo.set("data-barrido-titulo", "")
        for indice in indices:
            grafico.remove(piezas[indice])
            grupo.append(piezas[indice])


def exportar_mesa(origen, destino, numero, imagenes):
    raiz = ET.parse(origen).getroot()
    raiz[1].set("data-fondo-lienzo", "")
    texturas = raiz[3]
    referencias_texturas = {n.get(XLINK) for n in texturas.iter(f"{{{SVG}}}use")}
    raiz.remove(texturas)
    referencias_contenido = {n.get(XLINK) for n in raiz.iter(f"{{{SVG}}}use")}
    for imagen in raiz[0].findall(f"{{{SVG}}}image"):
        if f"#{imagen.get('id')}" in referencias_texturas - referencias_contenido:
            raiz[0].remove(imagen)
    prefijo = f"mesa-{numero}-"
    ids = {n.attrib["id"]: prefijo + n.attrib["id"] for n in raiz.iter() if "id" in n.attrib}
    objetos = list(raiz[2])
    marcar_lineas(numero, objetos)
    marcar_titulos(numero, objetos)

    for inicio, fin, fijos, duplicados in PORTADAS[numero]:
        for indice in duplicados:
            raiz[2].remove(objetos[indice])
        for indice in fijos:
            objeto = objetos[indice]
            envoltorio = ET.Element(f"{{{SVG}}}g", {"data-fija": f"{inicio} {fin}"})
            posicion = list(raiz[2]).index(objeto)
            raiz[2].remove(objeto)
            envoltorio.append(objeto)
            raiz[2].insert(posicion, envoltorio)

    if numero == 1:
        marcar_grafico_consecuencias(objetos)
        objetos[12].set("data-retrato-portada", "")
        objetos[14].set("data-retrato-introduccion", "")
        raiz[2].remove(objetos[90])
        raiz[2].insert(list(raiz[2]).index(objetos[14]), objetos[90])
        for indice in range(80, 86):
            raiz[2].remove(objetos[indice])
        for indice, nombre in FOTOS_HITOS.items():
            objetos[indice].set("data-foto-hito", nombre)
        for indice, (nombre, tipo) in RECONSTRUCCIONES.items():
            objetos[indice].set("data-evento", nombre)
            objetos[indice].set("data-tipo", tipo)

    if numero == 2:
        marcar_prision(objetos)
        objetos[55].set("data-ruta-catedral", "")
        for lugar, indices in (("envigado", (56, 57, 59, 60)), ("catedral", (58, 61, 62, 63))):
            for indice in indices:
                objetos[indice].set("data-lugar-ruta", lugar)
        # Deja espacio entre la foto fija y el encabezado del mapa.
        objetos[47].set("transform", "translate(108.2744 3729.755) scale(.8048)")

    # El segundo encabezado de ubicación repite el primero.
    if numero == 3:
        for grupo in objetos[44].iter():
            for trazo in grupo.findall(f"{{{SVG}}}line[@data-trazo='3-2']"):
                grupo.remove(trazo)
        marcar_fuga(objetos)
        marcar_grafico_busqueda(objetos[28])
        marcar_tequendama(objetos)
        marcar_ubicacion(objetos)
        marcar_versiones(objetos)
        marcar_graficos_cierre(objetos)
        fragmentos = list(objetos[74])
        for indice, fragmento in enumerate(fragmentos):
            if fragmento.text and "mesesde" in fragmento.text:
                fragmento.text = fragmento.text.replace("mesesde", "meses de")
                for siguiente in fragmentos[indice + 1:]:
                    if siguiente.get("y") != fragmento.get("y"):
                        break
                    siguiente.set("x", f"{float(siguiente.get('x')) + 6.5:.2f}")
        objetos[66].set("data-despiece-radio", "")
        objetos[76].attrib.update({
            "data-reproducir": "", "role": "button", "tabindex": "0",
            "aria-label": "Escuchar la grabación de la última llamada", "aria-pressed": "false",
        })
        for indice in range(50, 55):
            raiz[2].remove(objetos[indice])

    for nodo in raiz.iter():
        if "id" in nodo.attrib:
            nodo.set("id", ids[nodo.get("id")])
        referencia = nodo.attrib.pop(XLINK, "")
        if referencia.startswith("data:image/"):
            nodo.set("data-imagen", exportar_imagen(referencia, destino, imagenes))
        elif referencia.startswith("#"):
            nodo.set("href", f"#{ids[referencia[1:]]}")
        for atributo, valor in nodo.attrib.items():
            if "url(#" in valor:
                nodo.set(atributo, re.sub(r"url\(#([^\)]+)\)", lambda m: f"url(#{ids[m[1]]})", valor))
        if nodo.tag == f"{{{SVG}}}style":
            css = re.sub(r"\.cls-(\d+)", rf".{prefijo}cls-\1", nodo.text)
            css = re.sub(r"url\(#([^\)]+)\)", lambda m: f"url(#{ids[m[1]]})", css)
            for original, fuente in FUENTES.items():
                css = css.replace(original, fuente)
            nodo.text = css
        if "class" in nodo.attrib:
            nodo.set("class", " ".join(prefijo + clase for clase in nodo.get("class").split()))

    raiz.set("class", "mesa-diseno")
    ET.ElementTree(raiz).write(destino / f"mesa-{numero}.svg", encoding="unicode")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("referencias", type=Path, help="Carpeta con 1.svg, 2.svg y 3.svg")
    args = parser.parse_args()
    destino = Path(__file__).resolve().parents[1] / "public" / "lienzo"
    destino.mkdir(parents=True, exist_ok=True)
    imagenes = {}
    for numero in range(1, 4):
        exportar_mesa(args.referencias / f"{numero}.svg", destino, numero, imagenes)


if __name__ == "__main__":
    main()
