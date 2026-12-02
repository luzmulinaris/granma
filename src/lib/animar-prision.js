const SVG = 'http://www.w3.org/2000/svg';
const limitar = (valor) => Math.min(1, Math.max(0, valor));
const tramo = (posicion, inicio, fin) => limitar((posicion - inicio) / (fin - inicio));

export function prepararPrision(svg) {
  const giro = svg.querySelector('[data-giro-prision]');
  if (!giro) return null;

  const zoom = svg.querySelector('[data-zoom-prision]');
  const circulo = svg.querySelector('[data-circulo-prision]');
  const origen = [
    Number(circulo.getAttribute('cx')),
    Number(circulo.getAttribute('cy')),
  ];
  const { x, width } = giro.getBBox();
  const centro = x + width / 2;

  // El plano ampliado queda en su tramo mientras entra el dibujo de la habitación.
  const recorte = document.createElementNS(SVG, 'clipPath');
  recorte.id = 'encuadre-zoom-prision';
  const ventana = document.createElementNS(SVG, 'rect');
  ventana.setAttribute('width', '1920');
  ventana.setAttribute('y', '7199');
  ventana.setAttribute('height', '1156');
  recorte.append(ventana);
  svg.querySelector('defs').append(recorte);
  const marco = document.createElementNS(SVG, 'g');
  marco.setAttribute('clip-path', `url(#${recorte.id})`);
  zoom.before(marco);
  marco.append(zoom);

  const carteles = [...svg.querySelectorAll('[data-carteles-prision]')].map((grupo) => ({
    grupo,
    inicio: grupo.getBBox().y - 120,
    piezas: [...grupo.querySelectorAll('[data-cartel]')].map((pieza) => ({
      pieza, orden: Number(pieza.dataset.cartel),
    })),
  }));

  const reclusos = [...svg.querySelectorAll('[data-recluso]')];
  return { giro, zoom, circulo, origen, centro, carteles, reclusos, avance: 4900 };
}

export function animarPrision(prision, entrada, reducido) {
  prision.avance = Math.max(prision.avance, Math.min(10320, entrada));
  const posicion = reducido ? 10320 : prision.avance;
  if (posicion === prision.anterior && reducido === prision.reducido) return;
  prision.anterior = posicion;
  prision.reducido = reducido;

  const { giro, zoom, circulo, origen: [cx, cy], centro: gx, carteles } = prision;
  const vuelta = tramo(posicion, 5050, 5660);
  const angulo = vuelta * 2 * Math.PI;
  const ancho = Math.cos(angulo);
  const inclinacion = Math.sin(angulo) * 0.25;
  giro.setAttribute('transform',
    `matrix(${ancho} ${inclinacion} 0 1 ${gx * (1 - ancho)} ${-gx * inclinacion})`);
  giro.style.opacity = tramo(posicion, 4960, 5180);

  const acercamiento = reducido ? 0 : tramo(posicion, 8020, 8320);
  const escala = 1 + 1.3 * acercamiento ** 2;
  zoom.setAttribute('transform',
    `translate(${cx} ${cy}) scale(${escala}) translate(${-cx} ${-cy})`);
  circulo.style.opacity = reducido ? 1 : tramo(posicion, 7790, 7950) * (1 - acercamiento);

  for (const [indice, { grupo, inicio, piezas }] of carteles.entries()) {
    grupo.style.opacity = indice === 0 ? 1 - acercamiento : 1;
    for (const { pieza, orden } of piezas) {
      const desde = inicio + orden * 112;
      const progreso = tramo(posicion, desde, desde + 96);
      pieza.style.opacity = progreso;
      pieza.style.visibility = progreso > 0 ? '' : 'hidden';
    }
  }

  for (const [indice, ficha] of prision.reclusos.entries()) {
    const inicio = 9800 + indice * 85;
    const progreso = tramo(posicion, inicio, inicio + 120);
    ficha.style.opacity = progreso;
    ficha.style.visibility = progreso > 0 ? '' : 'hidden';
    ficha.style.translate = `0 ${(1 - progreso) * 36}px`;
  }
}
