const formatoTotal = new Intl.NumberFormat('es-AR', { useGrouping: true });

const tramo = (y, inicio, fin) => Math.max(0, Math.min(1, (y - inicio) / (fin - inicio)));

export function prepararGraficosCierre(svg) {
  const linea = svg.querySelector('[data-linea-cierre]');
  if (!linea) return null;

  const barras = [...svg.querySelectorAll('[data-barra-operativo]')].map((barra) => {
    const orden = Number(barra.dataset.barraOperativo);
    return {
      barra, orden,
      ancho: Number(barra.getAttribute('width')),
      y: Number(barra.getAttribute('y')),
      valor: svg.querySelector(`[data-valor-operativo="${orden}"]`),
    };
  });

  const [cifra, ...total] = svg.querySelectorAll('[data-total-operativo]');
  const { x, y, height } = cifra.getBBox();
  const contador = document.createElementNS(svg.namespaceURI, 'text');
  contador.setAttribute('x', String(x));
  contador.setAttribute('y', String(y + height));
  contador.setAttribute('font-size', String(height * 1.4));
  contador.setAttribute('class', cifra.getAttribute('class'));
  contador.setAttribute('data-contador-operativo', '');
  contador.setAttribute('aria-hidden', 'true');
  contador.style.fontFamily = 'var(--f-sans)';
  contador.style.fontVariantNumeric = 'tabular-nums';
  cifra.after(contador);

  return {
    contador, cifra, total,
    barras, linea, inicio: Math.min(...barras.map(({ y }) => y)),
    inicioLinea: Number(linea.getAttribute('x1')),
    finLinea: Number(linea.getAttribute('x2')),
  };
}

export function animarGraficosCierre(graficos, posicion, altoVentana, reducido) {
  // Espera a que la primera barra esté dentro de la ventana y deja que
  // la secuencia termine aunque el lector llegue rápido al pie de página.
  const visible = posicion + altoVentana * 0.6 >= graficos.inicio;
  if (visible === graficos.visible && reducido === graficos.reducido) return;
  graficos.visible = visible;
  graficos.reducido = reducido;
  cancelAnimationFrame(graficos.cuadro);

  if (reducido || !visible) {
    dibujar(graficos, reducido ? 1500 : 0);
    return;
  }

  const inicio = performance.now();
  function avanzar(ahora) {
    const tiempo = Math.min(1500, Math.max(0, ahora - inicio));
    dibujar(graficos, tiempo);
    if (tiempo < 1500) graficos.cuadro = requestAnimationFrame(avanzar);
  }
  graficos.cuadro = requestAnimationFrame(avanzar);
}

function dibujar(graficos, tiempo) {
  const total = tramo(tiempo, 0, 420);
  const cuenta = tramo(tiempo, 0, 1020);
  const valor = Math.round(15000 * (1 - (1 - cuenta) ** 2));
  const { contador, cifra } = graficos;
  const numero = formatoTotal.format(valor);
  if (contador.textContent !== numero) contador.textContent = numero;
  contador.style.opacity = cuenta === 1 ? 0 : total;
  contador.style.translate = `0 ${(1 - total) * 22}px`;
  cifra.style.opacity = cuenta === 1 ? 1 : 0;
  for (const pieza of graficos.total) {
    pieza.style.opacity = total;
    pieza.style.translate = `0 ${(1 - total) * 22}px`;
  }

  for (const { barra, orden, ancho, valor } of graficos.barras) {
    const inicio = 120 + orden * 240;
    const avance = tramo(tiempo, inicio, inicio + 500);
    barra.setAttribute('width', String(ancho * avance * (2 - avance)));
    valor.style.opacity = tramo(avance, 0.34, 0.92);
  }

  const cierre = tramo(tiempo, 1120, 1500);
  const { linea, inicioLinea, finLinea } = graficos;
  linea.style.visibility = cierre > 0 ? '' : 'hidden';
  linea.setAttribute('x2', String(inicioLinea + cierre * (finLinea - inicioLinea)));
}
