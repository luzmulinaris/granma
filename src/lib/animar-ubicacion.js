const SVG = 'http://www.w3.org/2000/svg';
const tramo = (y, inicio, fin) => Math.min(1, Math.max(0, (y - inicio) / (fin - inicio)));
const INICIO_PLANO = 7145;
export const INICIO_AUDIO_SENAL = 9470;
export const FIN_AUDIO_SENAL = 10410;

export function prepararUbicacion(svg) {
  const buscar = (fase) => svg.querySelector(`[data-plano-ubicacion="${fase}"]`);
  const base = buscar('base');
  if (!base) return null;
  const manzanas = buscar('manzanas');
  const sitios = buscar('sitios');
  const exacta = buscar('exacta');
  const plano = document.createElementNS(SVG, 'g');
  const recorrido = document.createElement('div');
  recorrido.className = 'recorrido-manzanas';
  recorrido.style.setProperty('--inicio-manzanas', INICIO_PLANO);
  recorrido.style.setProperty('--fin-manzanas', INICIO_AUDIO_SENAL);
  const superficie = document.createElementNS(SVG, 'svg');
  superficie.setAttribute('viewBox', `0 ${INICIO_PLANO} 1920 510`);
  superficie.append(plano);
  recorrido.append(superficie);
  svg.after(recorrido);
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
  for (const marca of marcas.slice(-12)) marca.setAttribute('data-sitio-posible', '');
  const punto = exacta.querySelector('.mesa-3-cls-120');
  punto.setAttribute('data-sitio-exacto', '');
  const pulso = punto.cloneNode(false);
  pulso.removeAttribute('data-sitio-exacto');
  pulso.classList.add('pulso-sitio-exacto');
  pulso.setAttribute('aria-hidden', 'true');
  punto.before(pulso);
  const { y: inicioPunto, height: altoPunto } = punto.getBBox();
  manzanas.remove();
  sitios.remove();
  const cita = svg.querySelector('[data-cita-senal]');
  return { plano, resaltados, marcas, exacta, pulso, cita, centroPunto: inicioPunto + altoPunto / 2 };
}

export function animarUbicacion(ubicacion, posicion, altoVentana, reducido) {
  const centro = posicion + altoVentana * 0.5;
  ubicacion.pulso.classList.toggle('pulso-sitio-exacto-visible', !reducido
    && centro >= FIN_AUDIO_SENAL + 60
    && posicion + altoVentana * 0.85 >= ubicacion.centroPunto);
  const y = Math.max(7100, Math.min(FIN_AUDIO_SENAL + 100, centro));
  if (ubicacion.anterior === y && ubicacion.reducido === reducido && ubicacion.alto === altoVentana) return;
  const { plano, resaltados, marcas, exacta } = ubicacion;
  if (ubicacion.alto !== altoVentana) {
    const escala = Math.min(1, altoVentana * 0.72 / 510);
    plano.setAttribute('transform', `translate(100 ${INICIO_PLANO}) scale(${escala}) translate(-100 ${-INICIO_PLANO})`);
  }
  ubicacion.alto = altoVentana;
  ubicacion.anterior = y;
  ubicacion.reducido = reducido;
  const progreso = (inicio, fin) => reducido ? Number(y >= inicio) : tramo(y, inicio, fin);
  const opacidad = progreso(7275, 7530) * (1 - progreso(INICIO_AUDIO_SENAL - 160, INICIO_AUDIO_SENAL));
  plano.style.opacity = opacidad;
  plano.style.visibility = opacidad > 0 ? '' : 'hidden';

  resaltados.style.opacity = progreso(8080, 8240);
  marcas.forEach((marca, indice) => {
    const inicio = 8513 + Math.max(0, indice - 6) * 8;
    marca.style.opacity = progreso(inicio, inicio + 68);
  });
  const aparicionExacta = progreso(FIN_AUDIO_SENAL, FIN_AUDIO_SENAL + 100);
  exacta.style.opacity = aparicionExacta;
  if (ubicacion.cita) ubicacion.cita.style.opacity = 1 - aparicionExacta;
}
