const SVG = 'http://www.w3.org/2000/svg';
const CENTRO_X = 1446.93;
const CENTRO_Y = 11603.95;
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

  const rotulos = [];
  for (const orden of new Set(sectores.map((sector) => sector.orden))) {
    const letras = [...svg.querySelectorAll(`text[data-rotulo-consecuencias="${orden}"]`)];
    const [primera] = letras;
    const ultima = letras.at(-1);
    const inicio = primera.transform.baseVal.consolidate().matrix;
    const fin = ultima.transform.baseVal.consolidate().matrix;
    const radio = Math.hypot(inicio.e - CENTRO_X, inicio.f - CENTRO_Y);
    const arco = document.createElementNS(SVG, 'path');
    arco.id = `arco-consecuencias-${orden}`;
    arco.setAttribute('d', `M ${inicio.e} ${inicio.f} A ${radio} ${radio} 0 0 1 ${fin.e} ${fin.f}`);
    svg.querySelector('defs').append(arco);

    const etiqueta = letras.map((letra) => letra.textContent).join('').trim()
      .replace(/\s+/g, ' ').toLocaleLowerCase('es');
    const pieza = primera.cloneNode(false);
    pieza.removeAttribute('transform');
    pieza.setAttribute('text-anchor', 'middle');
    const textoCurvo = document.createElementNS(SVG, 'textPath');
    textoCurvo.setAttribute('href', `#${arco.id}`);
    textoCurvo.setAttribute('startOffset', '50%');
    textoCurvo.textContent = etiqueta;
    pieza.append(textoCurvo);
    primera.replaceWith(pieza);
    letras.slice(1).forEach((letra) => letra.remove());

    document.fonts.ready.then(() => {
      pieza.textContent = etiqueta;
      const ancho = pieza.getComputedTextLength();
      const espacio = arco.getTotalLength() * 0.97;
      if (ancho > espacio) {
        pieza.style.fontSize = `${parseFloat(getComputedStyle(pieza).fontSize) * espacio / ancho}px`;
      }
      pieza.replaceChildren(textoCurvo);
    });
    rotulos.push({ pieza, orden });
  }

  const desplazamiento = Number(svg.querySelector('[data-desplazamiento-consecuencias]')?.dataset.desplazamientoConsecuencias ?? 0);
  return { sectores, ejes, rotulos, desplazamiento };
}

export function animarConsecuencias(grafico, entrada, reducido) {
  const y = reducido ? 11850 : Math.min(11850, entrada - grafico.desplazamiento);
  if (y === grafico.anterior) return;
  grafico.anterior = y;
  for (const eje of grafico.ejes) eje.style.opacity = tramo(y, 11155, 11330);
  for (const { pieza, orden } of grafico.sectores) {
    const avance = tramo(y, 11240 + orden * 78, 11415 + orden * 78);
    const escala = avance * (2 - avance);
    pieza.style.opacity = avance;
    pieza.setAttribute('transform', `translate(${CENTRO_X} ${CENTRO_Y}) scale(${escala}) translate(${-CENTRO_X} ${-CENTRO_Y})`);
  }
  for (const { pieza, orden } of grafico.rotulos) {
    pieza.style.opacity = tramo(y, 11380 + orden * 78, 11455 + orden * 78);
  }
}
