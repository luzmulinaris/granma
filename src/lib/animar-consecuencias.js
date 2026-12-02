const tramo = (y, inicio, fin) => Math.min(1, Math.max(0, (y - inicio) / (fin - inicio)));

export function prepararConsecuencias(svg) {
  const sectores = [...svg.querySelectorAll('[data-sector-consecuencias]')].map((pieza) => ({
    pieza, orden: Number(pieza.dataset.sectorConsecuencias),
  }));
  if (!sectores.length) return null;

  const ejes = [...svg.querySelectorAll('[data-eje-consecuencias]')];
  for (const eje of ejes) {
    const textos = eje.localName === 'text' ? [eje] : eje.querySelectorAll('text');
    for (const texto of textos) {
      texto.textContent = [...texto.querySelectorAll('tspan')].map((tspan) => tspan.textContent).join('');
    }
  }

  const rotulos = [...svg.querySelectorAll('[data-rotulo-consecuencias]')].map((pieza) => ({
    pieza, orden: Number(pieza.dataset.rotuloConsecuencias),
  }));

  function ajustarCurvas() {
    for (const { pieza, orden } of rotulos) {
      if (pieza.localName !== 'text') continue;
      const siguiente = pieza.nextElementSibling;
      if (siguiente?.localName !== 'text' || Number(siguiente.dataset.rotuloConsecuencias) !== orden) continue;
      const a = pieza.transform.baseVal.consolidate().matrix;
      const b = siguiente.transform.baseVal.consolidate().matrix;
      const espacio = Math.hypot(b.e - a.e, b.f - a.f) / Math.hypot(a.a, a.b);
      if (espacio > 1 && pieza.textContent.trim() && pieza.getComputedTextLength() > espacio) {
        pieza.setAttribute('textLength', String(espacio * 0.94));
        pieza.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    }
  }

  document.fonts.ready.then(ajustarCurvas);
  return { sectores, ejes, rotulos };
}

export function animarConsecuencias(grafico, entrada, reducido) {
  const y = reducido ? 11850 : Math.min(11850, entrada);
  if (y === grafico.anterior) return;
  grafico.anterior = y;
  for (const eje of grafico.ejes) eje.style.opacity = tramo(y, 11155, 11330);
  for (const { pieza, orden } of grafico.sectores) {
    const avance = tramo(y, 11240 + orden * 78, 11415 + orden * 78);
    const escala = avance * (2 - avance);
    pieza.style.opacity = avance;
    pieza.setAttribute('transform', `translate(1446.93 11603.95) scale(${escala}) translate(-1446.93 -11603.95)`);
  }
  for (const { pieza, orden } of grafico.rotulos) {
    pieza.style.opacity = tramo(y, 11380 + orden * 78, 11455 + orden * 78);
  }
}
