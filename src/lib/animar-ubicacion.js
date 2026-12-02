const SVG = 'http://www.w3.org/2000/svg';
const tramo = (y, inicio, fin) => Math.min(1, Math.max(0, (y - inicio) / (fin - inicio)));

export function prepararUbicacion(svg) {
  const buscar = (fase) => svg.querySelector(`[data-plano-ubicacion="${fase}"]`);
  const base = buscar('base');
  if (!base) return null;
  const manzanas = buscar('manzanas');
  const sitios = buscar('sitios');
  const exacta = buscar('exacta');
  const plano = document.createElementNS(SVG, 'g');
  base.before(plano);
  plano.append(base);
  base.querySelector('.mesa-3-cls-45')?.setAttribute('class', 'mesa-3-cls-134');

  // Las cuatro ilustraciones originales comparten la misma cuadrícula.
  // Registramos sus marcas sobre el plano base para conservarlo entre hitos.
  const resaltados = document.createElementNS(SVG, 'g');
  resaltados.setAttribute('data-manzanas-resaltadas', '');
  resaltados.setAttribute('transform', 'translate(0 -847.3)');
  for (const pieza of manzanas.querySelectorAll('.mesa-3-cls-45, .mesa-3-cls-22, .mesa-3-cls-8')) {
    resaltados.append(pieza.cloneNode(true));
  }
  plano.append(resaltados);

  function superponer(original, escala, x, y, selector) {
    const capa = document.createElementNS(SVG, 'g');
    capa.setAttribute('transform', `translate(${x} ${y}) scale(${escala})`);
    const piezas = [...original.querySelectorAll(selector)].map((pieza) => pieza.cloneNode(true));
    capa.append(...piezas);
    plano.append(capa);
    return piezas;
  }

  const escala = 112 / 115.1;
  const marcas = superponer(sitios, escala, 102.04 - 96.74 * escala, 7145.18 - 8685.61 * escala,
    '.mesa-3-cls-76, .mesa-3-cls-9, .mesa-3-cls-4, .mesa-3-cls-120');
  const [punto] = superponer(exacta, escala, 102.04 - 247.57 * escala, 7145.18 - 10398.57 * escala,
    '.mesa-3-cls-120');
  for (const marca of marcas.slice(-12)) marca.setAttribute('data-sitio-posible', '');
  punto.setAttribute('data-sitio-exacto', '');
  for (const original of [manzanas, sitios, exacta]) original.remove();
  return { plano, resaltados, marcas, punto };
}

export function animarUbicacion(ubicacion, entrada, reducido) {
  const y = Math.max(7100, Math.min(10470, entrada));
  if (ubicacion.anterior === y && ubicacion.reducido === reducido) return;
  ubicacion.anterior = y;
  ubicacion.reducido = reducido;
  const { plano, resaltados, marcas, punto } = ubicacion;
  const progreso = (inicio, fin) => reducido ? Number(y >= inicio) : tramo(y, inicio, fin);
  const llegada = progreso(10295, 10415);
  const desplazamiento = Math.max(0, y - 7730);
  const escala = 1 - 0.35 * progreso(9070, 9460) + 0.28 * llegada;
  const transicion = progreso(9210, 9530) * (1 - progreso(9960, 10295));
  const opacidad = progreso(7275, 7530) * (1 - 0.72 * transicion);
  plano.style.opacity = opacidad;
  plano.style.visibility = opacidad > 0 ? '' : 'hidden';
  plano.setAttribute('transform', `translate(100 ${7145 + desplazamiento}) scale(${escala}) translate(-100 -7145)`);

  resaltados.style.opacity = progreso(8430, 8590) * (1 - llegada);
  marcas.forEach((marca, indice) => {
    const inicio = 8740 + Math.max(0, indice - 6) * 8;
    marca.style.opacity = progreso(inicio, inicio + 68) * (1 - llegada);
  });
  punto.style.opacity = llegada;
}
