const SVG = 'http://www.w3.org/2000/svg';
// Punto de entrada de cada línea, justo debajo de la bajada de su portada.
const INICIOS_TRAS_PORTADA = {
  '1-1': 2690,
  '1-2': 5200,
  '2-1': 685,
  '2-2': 10960,
  '3-1': 7510,
  '3-2': 12720,
};

const limitar = (valor) => Math.max(0, Math.min(1, valor));

function contenidoDelHito(nodo) {
  if (nodo.hasAttribute('data-trazo')) return [];
  if (!nodo.querySelector('[data-trazo]')) return [nodo];
  return [...nodo.children].flatMap(contenidoDelHito);
}

export function prepararLineas(svg, parte) {
  const lineas = new Map();

  for (const nodo of svg.querySelectorAll('[data-hito]')) {
    const [clave, posicion] = nodo.dataset.hito.split(' ');
    if (!lineas.has(clave)) lineas.set(clave, { hitos: [], alcance: -Infinity });
    if (nodo.hasAttribute('data-linea-ubicacion')) lineas.get(clave).sigueScroll = true;
    const boton = nodo.dataset.evento
      ? parte.querySelector(`[data-reconstruccion="${nodo.dataset.evento}"]`)
      : null;
    lineas.get(clave).hitos.push({
      y: Number(posicion),
      contenido: contenidoDelHito(nodo),
      boton,
    });
  }

  for (const [clave, linea] of lineas) {
    const primerHito = Math.min(...linea.hitos.map(({ y }) => y));
    linea.inicio = INICIOS_TRAS_PORTADA[clave] ?? primerHito;
    const recorte = document.createElementNS(SVG, 'clipPath');
    recorte.id = `recorrido-linea-${clave}`;
    linea.ventana = document.createElementNS(SVG, 'rect');
    linea.ventana.setAttribute('width', '1920');
    recorte.append(linea.ventana);
    svg.querySelector('defs').append(recorte);
    linea.trazos = [...svg.querySelectorAll(`[data-trazo="${clave}"]`)];
    // Extendemos el trazo hacia la portada en la misma columna de los hitos.
    const segmento = linea.trazos.find((trazo) => trazo.localName === 'line');
    if (segmento && linea.inicio < primerHito) {
      const entrada = segmento.cloneNode(false);
      entrada.removeAttribute('data-trazo');
      entrada.setAttribute('y1', String(linea.inicio));
      entrada.setAttribute('y2', String(primerHito));
      segmento.before(entrada);
      linea.trazos.push(entrada);
    }
    linea.fin = Math.max(...linea.hitos.map(({ y }) => y + 42));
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
    const alcance = linea.sigueScroll ? entrada : Math.max(linea.alcance, entrada);
    const posicion = reducido ? linea.fin : Math.min(alcance, linea.fin);
    if (linea.anterior === posicion) continue;
    linea.alcance = alcance;
    linea.anterior = posicion;

    // El primer segmento entra hacia arriba. A partir del primer punto
    // el extremo inferior acompaña el avance por los hitos.
    const apareciendo = limitar((posicion - inicio + 96) / 96);
    const borde = inicio + 35 - apareciendo * 49;
    const extremo = Math.max(inicio + 35, posicion + (linea.sigueScroll ? 0 : 24));
    ventana.setAttribute('y', String(borde));
    ventana.setAttribute('height', String(apareciendo * (extremo - borde)));

    for (const { y, contenido, boton } of hitos) {
      const progreso = limitar((posicion - y + 62) / 104);
      const visible = progreso > 0 ? '' : 'hidden';
      const subida = (1 - progreso) * 44;
      for (const pieza of contenido) {
        pieza.style.opacity = progreso;
        pieza.style.visibility = visible;
        pieza.style.translate = `0 ${subida}px`;
      }
      if (boton) {
        boton.style.opacity = progreso;
        boton.style.visibility = visible;
        boton.style.translate = `0 calc(var(--unidad-lienzo) * ${subida})`;
      }
    }
  }
}
