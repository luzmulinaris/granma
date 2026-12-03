const SVG = 'http://www.w3.org/2000/svg';
const tramo = (y, inicio, fin) => Math.max(0, Math.min(1, (y - inicio) / (fin - inicio)));
const FOCO_X = 1060;
const FOCO_Y = 6300;

export function prepararTequendama(svg) {
  const zoom = svg.querySelector('[data-zoom-hotel]');
  if (!zoom) return null;
  const detalle = svg.querySelector('[data-detalle-hotel]');

  // La ampliación queda dentro del tramo del hotel, antes del próximo núcleo.
  const recorte = document.createElementNS(SVG, 'clipPath');
  recorte.id = 'encuadre-hotel-tequendama';
  const ventana = document.createElementNS(SVG, 'rect');
  ventana.setAttribute('width', '1920');
  ventana.setAttribute('height', '6930');
  recorte.append(ventana);
  svg.querySelector('defs').append(recorte);
  const marco = document.createElementNS(SVG, 'g');
  marco.setAttribute('clip-path', `url(#${recorte.id})`);
  zoom.before(marco);
  marco.append(zoom, detalle);

  function prepararTrazo(linea) {
    return { linea, longitud: linea.getTotalLength() };
  }

  const carteles = [...svg.querySelectorAll('[data-linea-hotel]')].map((grupo) => {
    const orden = grupo.dataset.lineaHotel;
    return {
      ...prepararTrazo(grupo.querySelector('polyline')),
      punto: grupo.querySelector('rect'),
      cartel: svg.querySelector(`[data-cartel-hotel="${orden}"]`),
      inicio: [4780, 4980, 6370][Number(orden)],
    };
  });

  const linea = svg.querySelector('[data-conector-hotel]');
  linea.style.strokeWidth = '3px';
  const [derecha, origen, izquierda] = Array.from(linea.points, ({ x, y }) => ({ x, y }));
  const { cx, cy, r } = zoom.querySelector('circle');
  const conector = {
    linea, origen, extremos: [derecha, izquierda],
    centroX: cx.baseVal.value, centroY: cy.baseVal.value, radio: r.baseVal.value,
  };
  return { zoom, detalle, carteles, conector };
}

function dibujar({ linea, longitud }, progreso) {
  linea.style.visibility = progreso > 0 ? '' : 'hidden';
  linea.style.strokeDasharray = progreso === 1 ? '' : longitud;
  linea.style.strokeDashoffset = (1 - progreso) * longitud;
}

function unirAlZoom(conector, escala) {
  const { linea, origen, extremos, centroX, centroY, radio } = conector;
  const centro = {
    x: FOCO_X + (centroX - FOCO_X) * escala,
    y: FOCO_Y + (centroY - FOCO_Y) * escala,
  };
  const dx = centro.x - origen.x;
  const dy = centro.y - origen.y;
  const radioEscalado = radio * escala;
  const distanciaCentro = dx * dx + dy * dy;
  const distancias = extremos.map(({ x, y }) => {
    const largo = Math.hypot(x - origen.x, y - origen.y);
    const ux = (x - origen.x) / largo;
    const uy = (y - origen.y) / largo;
    const proyeccion = dx * ux + dy * uy;
    const interseccion = proyeccion ** 2 - distanciaCentro + radioEscalado ** 2;
    if (interseccion < 0) {
      // Si el borde se achica fuera de la trayectoria, apuntamos al centro.
      const largoCentro = Math.hypot(dx, dy);
      const distancia = largoCentro - radioEscalado + 1;
      return { x: origen.x + distancia * dx / largoCentro, y: origen.y + distancia * dy / largoCentro, distancia };
    }
    const distancia = proyeccion - Math.sqrt(interseccion) + 1;
    return { x: origen.x + distancia * ux, y: origen.y + distancia * uy, distancia };
  });
  const [derecha, izquierda] = distancias;
  linea.setAttribute('points', `${derecha.x} ${derecha.y} ${origen.x} ${origen.y} ${izquierda.x} ${izquierda.y}`);
  conector.longitud = derecha.distancia + izquierda.distancia;
}

export function animarTequendama(hotel, entrada, reducido) {
  const y = reducido ? 6830 : Math.max(0, Math.min(6830, entrada));
  if (hotel.anterior === y && hotel.reducido === reducido) return;
  hotel.anterior = y;
  hotel.reducido = reducido;

  for (const hito of hotel.carteles) {
    const { cartel, punto, inicio } = hito;
    const trazo = tramo(y, inicio, inicio + 138);
    dibujar(hito, trazo);
    punto.style.opacity = tramo(y, inicio + 110, inicio + 168);
    const aparicion = tramo(y, inicio + 26, inicio + 105);
    cartel.style.opacity = aparicion;
    cartel.style.translate = `0 ${(1 - aparicion) * 22}px`;
  }

  const avance = tramo(y, 5800, 6720);
  const escala = 0.68 + 0.16 * avance * avance * (3 - 2 * avance);
  const acercamiento = `translate(${FOCO_X} ${FOCO_Y}) scale(${escala}) translate(${-FOCO_X} ${-FOCO_Y})`;
  unirAlZoom(hotel.conector, escala);
  dibujar(hotel.conector, tramo(y, 5440, 5930));
  hotel.zoom.setAttribute('transform', acercamiento);
  hotel.detalle.setAttribute('transform', acercamiento);
}
