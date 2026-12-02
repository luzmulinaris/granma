const SVG = 'http://www.w3.org/2000/svg';
const tramo = (y, inicio, fin) => Math.max(0, Math.min(1, (y - inicio) / (fin - inicio)));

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

  return {
    zoom, detalle, carteles, avance: 0,
    conector: prepararTrazo(svg.querySelector('[data-conector-hotel]')),
  };
}

function dibujar({ linea, longitud }, progreso) {
  linea.style.visibility = progreso > 0 ? '' : 'hidden';
  linea.style.strokeDasharray = progreso === 1 ? '' : longitud;
  linea.style.strokeDashoffset = (1 - progreso) * longitud;
}

export function animarTequendama(hotel, entrada, reducido) {
  hotel.avance = Math.max(hotel.avance, Math.min(6830, entrada));
  const y = reducido ? 6830 : hotel.avance;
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

  dibujar(hotel.conector, tramo(y, 5440, 5930));
  const avance = tramo(y, 5800, 6720);
  const escala = reducido ? 1 : 0.88 + 0.4 * avance * avance * (3 - 2 * avance);
  const acercamiento = `translate(1060 6300) scale(${escala}) translate(-1060 -6300)`;
  hotel.zoom.setAttribute('transform', acercamiento);
  hotel.detalle.setAttribute('transform', acercamiento);
}
