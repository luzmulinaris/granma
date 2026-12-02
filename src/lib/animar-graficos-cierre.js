const tramo = (y, inicio, fin) => Math.max(0, Math.min(1, (y - inicio) / (fin - inicio)));

export function prepararGraficosCierre(svg) {
  const linea = svg.querySelector('[data-linea-cierre]');
  if (!linea) return null;

  const barras = [...svg.querySelectorAll('[data-barra-operativo]')].map((barra) => {
    const orden = Number(barra.dataset.barraOperativo);
    return {
      barra, orden,
      ancho: Number(barra.getAttribute('width')),
      valor: svg.querySelector(`[data-valor-operativo="${orden}"]`),
    };
  });

  return {
    barras, linea,
    inicioLinea: Number(linea.getAttribute('x1')),
    finLinea: Number(linea.getAttribute('x2')),
    total: [...svg.querySelectorAll('[data-total-operativo]')],
  };
}

export function animarGraficosCierre(graficos, posicion, altoVentana, reducido) {
  const y = reducido ? 14830 : Math.min(14830, posicion + altoVentana * 0.9);
  const borde = reducido ? 14830 : Math.min(14830, posicion + altoVentana);
  if (y === graficos.anterior && borde === graficos.borde) return;
  graficos.anterior = y;
  graficos.borde = borde;

  const total = tramo(y, 14205, 14365);
  for (const pieza of graficos.total) {
    pieza.style.opacity = total;
    pieza.style.translate = `0 ${(1 - total) * 22}px`;
  }

  for (const { barra, orden, ancho, valor } of graficos.barras) {
    const inicio = 14210 + orden * 128;
    const avance = tramo(y, inicio, inicio + 185);
    barra.setAttribute('width', String(ancho * avance * (2 - avance)));
    valor.style.opacity = tramo(avance, 0.34, 0.92);
  }

  const cierre = tramo(borde, 14655, 14805);
  const { linea, inicioLinea, finLinea } = graficos;
  linea.style.visibility = cierre > 0 ? '' : 'hidden';
  linea.setAttribute('x2', String(inicioLinea + cierre * (finLinea - inicioLinea)));
}
