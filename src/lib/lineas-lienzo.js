const SVG = 'http://www.w3.org/2000/svg';
const limitar = (valor) => Math.max(0, Math.min(1, valor));
// Coordenadas del primer hito, con margen para la bajada de cada portada.
const PRIMEROS_HITOS = {
  '1-1': 2745,
  '1-2': 5360,
  '2-1': 800,
  '2-2': 11115,
  '3-1': 8260,
};

function adelantarPrimerHito(svg, linea, inicio) {
  const posicionOriginal = linea.inicio;
  const desplazamiento = inicio - posicionOriginal;
  const segmento = linea.trazos.find((trazo) => trazo.localName === 'line');
  if (!segmento || desplazamiento >= 0) return;
  for (const hito of linea.hitos.filter(({ y }) => y === posicionOriginal)) {
    hito.y = inicio;
    for (const pieza of [...hito.contenido, hito.foto].filter(Boolean)) {
      const grupo = document.createElementNS(SVG, 'g');
      grupo.setAttribute('transform', `translate(0 ${desplazamiento})`);
      svg.append(grupo);
      grupo.append(pieza);
    }
    if (hito.boton) {
      hito.boton.style.marginTop = `calc(var(--unidad-lienzo) * ${desplazamiento})`;
    }
  }
  const punto = linea.trazos.find((trazo) => {
    if (trazo.localName !== 'path') return false;
    const { y, height } = trazo.getBBox();
    return Math.abs(y + height / 2 - posicionOriginal) < 4;
  });
  if (punto) {
    const marco = document.createElementNS(SVG, 'g');
    svg.append(marco);
    marco.append(punto);
    punto.setAttribute('transform', `translate(0 ${desplazamiento})`);
    linea.trazos[linea.trazos.indexOf(punto)] = marco;
  }
  const extension = segmento.cloneNode(false);
  extension.setAttribute('y1', String(inicio));
  extension.setAttribute('y2', String(posicionOriginal + 2));
  svg.append(extension);
  linea.trazos.push(extension);
  linea.inicio = inicio;
}

export function contenidoDelHito(nodo) {
  if (nodo.hasAttribute('data-trazo')) return [];
  if (!nodo.querySelector('[data-trazo]')) return [nodo];
  return [...nodo.children].flatMap(contenidoDelHito);
}

export function limitesDelTexto(pieza) {
  const { y, height } = pieza.getBBox();
  const matriz = pieza.transform.baseVal.consolidate()?.matrix;
  return {
    inicio: matriz ? y * matriz.d + matriz.f : y,
    fin: matriz ? (y + height) * matriz.d + matriz.f : y + height,
  };
}

function revelar(pieza, avance, desplazamiento) {
  pieza.style.opacity = avance;
  pieza.style.visibility = avance > 0 ? '' : 'hidden';
  pieza.style.translate = desplazamiento;
}

export function prepararLineas(svg, parte) {
  const lineas = new Map();

  for (const nodo of svg.querySelectorAll('[data-hito]')) {
    const [clave, posicion] = nodo.dataset.hito.split(' ');
    if (!lineas.has(clave)) lineas.set(clave, { hitos: [] });
    if (nodo.hasAttribute('data-linea-ubicacion')) lineas.get(clave).sigueScroll = true;
    const boton = nodo.dataset.evento
      ? parte.querySelector(`[data-reconstruccion="${nodo.dataset.evento}"]`)
      : null;
    const contenido = contenidoDelHito(nodo);
    const foto = boton ? svg.querySelector(`[data-foto-hito="${nodo.dataset.evento}"]`) : null;
    if (boton) contenido.sort((a, b) => limitesDelTexto(a).inicio - limitesDelTexto(b).inicio);
    lineas.get(clave).hitos.push({
      y: Number(posicion),
      contenido,
      boton, foto,
    });
  }

  for (const [clave, linea] of lineas) {
    linea.inicio = Math.min(...linea.hitos.map(({ y }) => y));
    const recorte = document.createElementNS(SVG, 'clipPath');
    recorte.id = `recorrido-linea-${clave}`;
    linea.ventana = document.createElementNS(SVG, 'rect');
    linea.ventana.setAttribute('width', '1920');
    recorte.append(linea.ventana);
    svg.querySelector('defs').append(recorte);
    linea.trazos = [...svg.querySelectorAll(`[data-trazo="${clave}"]`)];
    if (clave in PRIMEROS_HITOS) adelantarPrimerHito(svg, linea, PRIMEROS_HITOS[clave]);
    if (linea.sigueScroll) {
      // La línea continúa debajo de la bajada de «La última señal».
      const tramo = linea.trazos.find((nodo) => nodo.localName === 'line'
        && Number(nodo.getAttribute('y1')) > 9845 && Number(nodo.getAttribute('y2')) < 9450);
      if (tramo) {
        const salida = tramo.cloneNode(false);
        tramo.setAttribute('y1', '9450');
        salida.setAttribute('y2', '9845');
        tramo.after(salida);
        linea.trazos.push(salida);
      }
    }
    linea.fin = Math.max(...linea.hitos.map(({ y, boton }) => y + (boton ? 175 : 42)));
    for (const trazo of linea.trazos) {
      const { y, height } = trazo.getBBox();
      linea.fin = Math.max(linea.fin, y + height + 4);
      trazo.setAttribute('clip-path', `url(#${recorte.id})`);
    }
  }

  return [...lineas.values()];
}

export function animarLineas(lineas, entrada, reducido) {
  for (const linea of lineas) {
    const { inicio, ventana, hitos } = linea;
    const posicion = reducido ? linea.fin : Math.min(entrada, linea.fin);
    if (linea.anterior === posicion) continue;
    linea.anterior = posicion;

    // El primer segmento entra hacia arriba. A partir del primer punto
    // el extremo inferior acompaña el avance por los hitos.
    const apareciendo = limitar((posicion - inicio + 62) / 104);
    const borde = inicio + 35 - apareciendo * 49;
    const extremo = Math.max(inicio + 35, posicion + (linea.sigueScroll ? 0 : 24));
    ventana.setAttribute('y', String(borde));
    ventana.setAttribute('height', String(apareciendo * (extremo - borde)));

    for (const { y, contenido, boton, foto } of hitos) {
      const progreso = limitar((posicion - y + 62) / 104);
      contenido.forEach((pieza, indice) => {
        const avance = boton ? limitar((posicion - y + 62 - indice * 42) / 104) : progreso;
        if (pieza.hasAttribute('data-fecha-hito')) {
          pieza.style.visibility = avance > 0 ? '' : 'hidden';
          pieza.style.clipPath = avance === 1 ? '' : `inset(-2px ${(1 - avance) * 100}% -2px -2px) fill-box`;
        } else {
          revelar(pieza, avance, `0 ${(1 - avance) * 44}px`);
        }
      });
      if (boton) {
        const avance = limitar((posicion - y + 62 - contenido.length * 42) / 80);
        revelar(boton, avance, `0 calc(var(--unidad-lienzo) * ${(1 - avance) * 24})`);
      }
      if (foto) {
        const avance = limitar((posicion - y + 15) / 155);
        revelar(foto, avance, `${(1 - avance) * 72}px 0`);
      }
    }
  }
}
