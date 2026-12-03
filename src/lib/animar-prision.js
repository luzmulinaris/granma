const SVG = 'http://www.w3.org/2000/svg';
const crear = (nombre) => document.createElementNS(SVG, nombre);
const tramo = (y, inicio, fin) => Math.min(1, Math.max(0, (y - inicio) / (fin - inicio)));
const suavizar = (t) => t * t * (3 - 2 * t);
const INICIO = 4901.6816;
const FIN = 8354.5569;

export function prepararPrision(svg) {
  const paisaje = svg.querySelector('[data-paisaje-prision]');
  if (!paisaje) return null;
  const giro = svg.querySelector('[data-giro-prision]');
  const circulo = svg.querySelector('[data-circulo-prision]');
  const carteles = [...svg.querySelectorAll('[data-carteles-prision]')].find(
    (grupo) => !grupo.hasAttribute('data-fotograma-prision'),
  );

  const fuentes = [];
  function original(nodo) {
    const marco = crear('g');
    nodo.before(marco);
    marco.append(nodo);
    fuentes.push(marco);
  }

  let numero = 0;
  function referenciar(nodo) {
    if (!nodo.id) nodo.id = `catedral-capa-${++numero}`;
    const uso = crear('use');
    uso.setAttribute('href', `#${nodo.id}`);
    return uso;
  }

  const bases = [svg.querySelector('[data-fondo-lienzo]'), paisaje.previousElementSibling];
  const fondo = document.createElement('div');
  fondo.className = 'recorrido-paisaje-prision';
  fondo.style.setProperty('--inicio-paisaje', INICIO);
  fondo.style.setProperty('--recorrido-paisaje', FIN - INICIO);
  fondo.hidden = true;
  const foto = document.createElement('img');
  foto.src = paisaje.getAttribute('href');
  foto.alt = '';
  const superficie = document.createElement('div');
  superficie.className = 'superficie-prision';
  const escena = crear('svg');
  escena.setAttribute('aria-hidden', 'true');
  superficie.append(foto, escena);
  fondo.append(superficie);
  svg.before(fondo);

  const ventana = crear('rect');
  ventana.setAttribute('width', '1920');
  const recorte = crear('clipPath');
  recorte.id = 'encuadre-prision-fija';
  recorte.append(ventana);
  svg.querySelector('defs').append(recorte);
  const marco = crear('g');
  marco.setAttribute('clip-path', `url(#${recorte.id})`);
  escena.append(marco);

  const modelo = crear('g');
  const exterior = referenciar(giro);
  exterior.setAttribute('y', String(-INICIO));
  modelo.append(exterior);
  const rotulos = crear('g');
  rotulos.setAttribute('transform', `translate(0 ${-5996.81})`);
  const etiquetas = [...carteles.querySelectorAll('[data-cartel]')].map((pieza) => {
    const copia = pieza.cloneNode(true);
    rotulos.append(copia);
    return copia;
  });
  modelo.append(rotulos);

  const habitacion = circulo.cloneNode(false);
  const centroX = Number(circulo.getAttribute('cx'));
  const centroY = Number(circulo.getAttribute('cy')) - 2280.82 - INICIO;
  habitacion.setAttribute('cy', String(centroY));
  modelo.append(habitacion);

  const interior = crear('g');
  // El corte del paisaje puede quedar por encima de los carteles inferiores.
  const recorridoInterior = fondo.cloneNode(false);
  const superficieInterior = superficie.cloneNode(false);
  const escenaInterior = escena.cloneNode(false);
  escenaInterior.classList.add('escena-interior-prision');
  escenaInterior.append(interior);
  superficieInterior.append(escenaInterior);
  recorridoInterior.append(superficieInterior);
  svg.after(recorridoInterior);
  const planta = crear('g');
  planta.setAttribute('transform', `translate(0 ${-FIN})`);
  const piezasInterior = [...svg.querySelectorAll('[data-interior-prision]')];
  const [, anotaciones, tituloOriginal, ...marcas] = piezasInterior;
  const tituloInterior = tituloOriginal.cloneNode(true);
  tituloInterior.removeAttribute('data-interior-prision');
  tituloInterior.removeAttribute('data-titulo-entrada');
  tituloInterior.removeAttribute('data-barrido-titulo');
  for (const nodo of piezasInterior) {
    planta.append(nodo === tituloOriginal ? tituloInterior : referenciar(nodo));
    original(nodo);
  }
  const [bordeJacuzzi, detalle, fondoJuegos, bordeJuegos, textoJuegos, fondoJacuzzi, textoJacuzzi] = anotaciones.children;
  const piezas = [...detalle.children];
  const cartelesInterior = [
    [piezas[0], ...piezas.slice(5, 8), marcas[0]],
    [piezas[1], ...piezas.slice(8, 11), marcas[1]],
    [piezas[2], ...piezas.slice(11, 14), marcas[2]],
    [piezas[3], fondoJacuzzi, bordeJacuzzi, textoJacuzzi, marcas[3]],
    [piezas[4], fondoJuegos, bordeJuegos, textoJuegos, marcas[4]],
  ];
  interior.append(planta);

  marco.append(modelo);
  for (const nodo of [paisaje, giro, carteles, circulo, ...svg.querySelectorAll('[data-fotograma-prision]')]) {
    original(nodo);
  }

  const { x, width } = giro.getBBox();
  const reclusos = [...svg.querySelectorAll('[data-recluso]')];
  return { fondo, bases, escena, recorridoInterior, escenaInterior, ventana, modelo, exterior, etiquetas, habitacion, interior,
    tituloInterior, cartelesInterior,
    centroX, centroY, ejeGiro: x + width / 2, fuentes, reclusos };
}

export function animarPrision(prision, posicion, altoVentana, reducido) {
  if (prision.reducido !== reducido) {
    prision.reducido = reducido;
    prision.avance = undefined;
    for (const fuente of prision.fuentes) fuente.style.opacity = reducido ? 1 : 0;
    prision.fondo.hidden = reducido;
    prision.recorridoInterior.hidden = reducido;
    for (const base of prision.bases) base.style.visibility = reducido ? '' : 'hidden';
    if (reducido) {
      for (const pieza of prision.cartelesInterior.flat()) pieza.style.removeProperty('opacity');
    }
  }

  if (!reducido) {
    const altoEscena = Math.min(altoVentana, 1200);
    const avance = Math.max(4600, Math.min(FIN, posicion));
    if (prision.alto !== altoEscena) {
      prision.escena.setAttribute('viewBox', `0 0 1920 ${altoEscena}`);
      prision.escenaInterior.setAttribute('viewBox', `0 0 1920 ${altoEscena}`);
      prision.ventana.setAttribute('height', String(altoEscena));
    }
    if (prision.avance !== avance || prision.alto !== altoEscena) {
      prision.avance = avance;
      prision.alto = altoEscena;

      const vuelta = tramo(avance, 4940, 5360);
      const angulo = vuelta * 2 * Math.PI;
      const ancho = Math.cos(angulo);
      const inclinacion = Math.sin(angulo) * 0.18;
      const gx = prision.ejeGiro;
      prision.exterior.setAttribute('transform',
        `matrix(${ancho} ${inclinacion} 0 1 ${gx * (1 - ancho)} ${-gx * inclinacion})`);
      prision.exterior.style.opacity = tramo(avance, 4790, 5140);

      const zoom = suavizar(tramo(avance, 7120, 8150));
      const fundido = suavizar(tramo(avance, 7650, 8190));
      const escalaBase = Math.min(1, altoEscena / 1110);
      const escala = escalaBase * (1 + zoom * 1.25);
      const { centroX: cx, centroY: cy } = prision;
      const focoX = cx + (960 - cx) * zoom;
      const focoY = cy * escalaBase + (altoEscena * 0.44 - cy * escalaBase) * zoom;
      prision.modelo.setAttribute('transform',
        `translate(${focoX} ${focoY}) scale(${escala}) translate(${-cx} ${-cy})`);
      prision.modelo.style.opacity = 1 - fundido;

      prision.habitacion.style.opacity = tramo(avance, 6570, 6900) * (1 - fundido);
      for (const etiqueta of prision.etiquetas) {
        const inicio = 5480 + Number(etiqueta.dataset.cartel) * 170;
        const aparicion = tramo(avance, inicio, inicio + 145);
        etiqueta.style.opacity = aparicion * (1 - zoom);
        etiqueta.style.translate = `0 ${(1 - aparicion) * 24}px`;
      }

      const escalaInterior = 1 - 0.13 * (1 - fundido);
      prision.interior.setAttribute('transform',
        `translate(960 480) scale(${escalaInterior}) translate(-960 -480)`);
      prision.interior.style.opacity = fundido;
      const barrido = tramo(avance, 7740, 7900);
      prision.tituloInterior.style.clipPath = barrido === 1 ? '' :
        `inset(-2px ${(1 - barrido) * 100}% -2px -2px) fill-box`;
      for (const [indice, cartel] of prision.cartelesInterior.entries()) {
        const inicio = 7900 + indice * 82;
        const aparicion = tramo(avance, inicio, inicio + 115);
        for (const pieza of cartel) pieza.style.opacity = aparicion;
      }
    }
  }

  const entrada = reducido ? 10320 : Math.max(9750, Math.min(10320, posicion + altoVentana * 0.78));
  if (entrada === prision.entradaReclusos) return;
  prision.entradaReclusos = entrada;
  for (const [indice, ficha] of prision.reclusos.entries()) {
    const inicio = 9800 + indice * 85;
    const progreso = tramo(entrada, inicio, inicio + 120);
    ficha.style.opacity = progreso;
    ficha.style.visibility = progreso > 0 ? '' : 'hidden';
    ficha.style.translate = `0 ${(1 - progreso) * 36}px`;
  }
}
