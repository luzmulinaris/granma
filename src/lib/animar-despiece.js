import { PIEZAS } from '../data/piezas-radio.js';

const SVG = 'http://www.w3.org/2000/svg';
const crear = (nombre) => document.createElementNS(SVG, nombre);

// Orden de las llamadas en el SVG, según el orden de aparición de las piezas.
const ROTULOS = [0, 1, 2, 3, 11, 4, 10, 5, 12, 6, 13, 7, 8, 14, 9];
const tramo = (y, inicio, fin) => Math.max(0, Math.min(1, (y - inicio) / (fin - inicio)));

export function prepararDespiece(svg) {
  const escena = svg.querySelector('[data-despiece-radio]');
  if (!escena) return null;
  const [ilustracion, ...anotaciones] = escena.children;
  const imagen = ilustracion.querySelector('image');
  const matriz = imagen.transform.baseVal.consolidate().matrix;
  const { x, y, width, height } = imagen.getBBox();
  const defs = svg.querySelector('defs');
  ilustracion.id = 'ilustracion-equipo-radio';
  const completa = crear('g');
  ilustracion.before(completa);
  completa.append(ilustracion);

  const piezas = PIEZAS.map(([, poligono], indice) => {
    const limite = crear('clipPath');
    limite.id = `recorte-radio-${indice}`;
    const forma = crear('polygon');
    forma.setAttribute('points', poligono.map(([px, py]) => {
      const punto = new DOMPoint(x + width * px / 100, y + height * py / 100).matrixTransform(matriz);
      return `${punto.x},${punto.y}`;
    }).join(' '));
    limite.append(forma);
    defs.append(limite);

    const capa = crear('g');
    const recorte = crear('g');
    recorte.setAttribute('clip-path', `url(#${limite.id})`);
    const arte = crear('use');
    arte.setAttribute('href', `#${ilustracion.id}`);
    recorte.append(arte);
    capa.append(recorte);
    completa.before(capa);

    const rotulo = ROTULOS[indice];
    return {
      capa,
      llamada: [...anotaciones.slice(rotulo * 2, rotulo * 2 + 2),
        ...anotaciones.slice(30 + rotulo * 3, 33 + rotulo * 3)],
    };
  });
  return { completa, piezas, inicio: ilustracion.getBBox().y };
}

export function animarDespiece(despiece, posicion, reducido, altoVentana) {
  const visible = posicion + altoVentana * 0.38 >= despiece.inicio;
  if (despiece.visible === visible && despiece.reducido === reducido) return;
  despiece.visible = visible;
  despiece.reducido = reducido;
  cancelAnimationFrame(despiece.cuadro);

  if (reducido || !visible) {
    dibujar(despiece, reducido ? 1 : 0);
    return;
  }

  const inicio = performance.now();
  function avanzar(ahora) {
    const avance = tramo(ahora - inicio, 0, 1650);
    dibujar(despiece, avance);
    if (avance < 1) despiece.cuadro = requestAnimationFrame(avanzar);
  }
  despiece.cuadro = requestAnimationFrame(avanzar);
}

function dibujar(despiece, avance) {
  const completa = tramo(avance, 0.86, 1);
  despiece.completa.style.opacity = completa;

  despiece.piezas.forEach(({ capa, llamada }, indice) => {
    const inicio = indice * 0.05;
    const progreso = tramo(avance, inicio, inicio + 0.15);
    capa.style.opacity = progreso * (1 - completa);
    capa.setAttribute('transform', `translate(0 ${(progreso - 1) * 32})`);
    const rotulo = tramo(avance, inicio + 0.035, inicio + 0.18);
    for (const elemento of llamada) {
      elemento.style.opacity = rotulo;
      elemento.style.visibility = rotulo > 0 ? '' : 'hidden';
    }
  });
}
