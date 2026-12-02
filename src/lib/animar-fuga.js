const SVG = 'http://www.w3.org/2000/svg';
const tramo = (y, inicio, fin) => Math.min(1, Math.max(0, (y - inicio) / (fin - inicio)));

export function prepararFuga(svg) {
  const escena = svg.querySelector('[data-escena-fuga]');
  if (!escena) return null;

  const [borde, plano, linea, punto, fondo, marco, texto] = escena.children;
  const circulo = svg.querySelector('[data-circulo-fuga]');
  // La ilustración queda en la columna derecha, con margen respecto del collage.
  const escala = 0.68;
  const ejeX = 1900;
  const ejeY = 1210;
  const transformacion = `translate(${ejeX} ${ejeY}) scale(${escala}) translate(${-ejeX} ${-ejeY})`;
  function envolver(nodos) {
    const grupo = document.createElementNS(SVG, 'g');
    nodos[0].before(grupo);
    grupo.append(...nodos);
    return grupo;
  }
  envolver([borde, plano]).setAttribute('transform', transformacion);
  const marca = envolver([punto]);
  marca.setAttribute('transform', transformacion);
  const cx = ejeX + (Number(circulo.getAttribute('cx')) - ejeX) * escala;
  const cy = ejeY + (Number(circulo.getAttribute('cy')) - ejeY) * escala;
  const radio = Number(circulo.getAttribute('r')) * escala;
  circulo.setAttribute('cx', String(cx));
  circulo.setAttribute('cy', String(cy));

  const cartel = envolver([fondo, marco, texto]);
  const { x, y, width, height } = fondo.getBBox();
  const izquierda = 920;
  cartel.setAttribute('transform', `translate(${izquierda - x} ${cy - y - height / 2})`);
  return { circulo, radio, marca, cartel, linea, cx, cy, extremo: izquierda + width };
}

export function animarFuga(fuga, entrada, reducido) {
  const y = reducido ? 1580 : Math.max(1170, Math.min(1580, entrada));
  if (fuga.anterior === y) return;
  fuga.anterior = y;
  const { circulo, radio, marca, cartel, linea, cx, cy, extremo } = fuga;

  const señal = tramo(y, 1170, 1360);
  circulo.setAttribute('r', String(radio * señal));
  circulo.style.opacity = señal;
  marca.style.opacity = señal;
  const trazo = tramo(y, 1325, 1530);
  linea.style.visibility = trazo > 0 ? '' : 'hidden';
  linea.setAttribute('x1', String(cx));
  linea.setAttribute('x2', String(cx + (extremo - cx) * trazo));
  linea.setAttribute('y1', String(cy));
  linea.setAttribute('y2', String(cy));
  const entradaCartel = tramo(y, 1440, 1580);
  cartel.style.opacity = entradaCartel;
  cartel.style.visibility = entradaCartel > 0 ? '' : 'hidden';
  cartel.style.translate = `0 ${(1 - entradaCartel) * 20}px`;
}
