import { animarFuga, prepararFuga } from './lib/animar-fuga.js';
import { animarConsecuencias, prepararConsecuencias } from './lib/animar-consecuencias.js';
import { animarGraficosCierre, prepararGraficosCierre } from './lib/animar-graficos-cierre.js';
import { animarDespiece, prepararDespiece } from './lib/animar-despiece.js';
import './styles/main.css';
import './styles/lienzo.css';
import { animarUbicacion, FIN_AUDIO_SENAL, INICIO_AUDIO_SENAL, prepararUbicacion } from './lib/animar-ubicacion.js';
import { prepararReconstrucciones } from './lib/visor-reconstruccion.js';
import { animarTequendama, prepararTequendama } from './lib/animar-tequendama.js';
import { animarPrision, prepararPrision } from './lib/animar-prision.js';
import { animarLineas, contenidoDelHito, limitesDelTexto, prepararLineas } from './lib/lineas-lienzo.js';

const mesas = [
  { alto: 10023.84, recorte: { desde: 4570, alto: 1000 }, capitulos: [
    ['portada', 'Portada', 0],
    ['poder', 'Escobar queda expuesto', 2160],
    ['confrontacion', 'Violencia para frenar la extradición', 4570],
    ['consecuencias', 'Las consecuencias de los atentados', 8900],
  ] },
  { alto: 12831.69, recorte: { desde: 3240, alto: 1450 }, margenFinal: 1160, capitulos: [
    ['entrega', 'Acuerdo de entrega con el gobierno', 0],
    ['catedral', 'Su prisión a medida: La Catedral', 3240],
    ['acuerdo', 'Las condiciones no se cumplen', 10366],
  ] },
  { alto: 14830.24, capitulos: [
    ['fuga', 'De vuelta a la clandestinidad', 0],
    ['bloque', 'Formación del Bloque de Búsqueda', 1806],
    ['tequendama', 'La familia de Escobar en Tequendama', 3655],
    ['ubicacion', 'Acercamiento a la ubicación', 6818],
    ['senal', 'Ubicación exacta', 9350],
    ['operativo', 'La búsqueda llega a su fin', 12113],
  ] },
];

const historia = document.querySelector('#historia');
const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
const baseLienzo = new URL(`${import.meta.env.BASE_URL}lienzo/`, document.baseURI);
const cabecera = document.querySelector('.cabecera-lienzo');
const botonIndice = document.querySelector('#boton-indice');
const indice = document.querySelector('#indice');
const lista = indice.querySelector('ol');

function ubicar(elemento, x, y) {
  elemento.style.left = `${x / 19.2}%`;
  elemento.style.top = `calc(var(--unidad-lienzo) * ${y})`;
  return elemento;
}

let referenciaCabecera = Math.max(0, window.scrollY);

function actualizarCabecera() {
  const y = Math.max(0, window.scrollY);
  const cambio = y - referenciaCabecera;
  if (y <= 8 || !indice.inert) {
    cabecera.classList.remove('oculta');
  } else if (Math.abs(cambio) >= 8) {
    cabecera.classList.toggle('oculta', cambio > 0);
  } else {
    return;
  }
  referenciaCabecera = y;
}

function abrirIndice(abrir) {
  if (abrir) cabecera.classList.remove('oculta');
  indice.classList.toggle('abierto', abrir);
  indice.inert = !abrir;
  botonIndice.setAttribute('aria-expanded', String(abrir));
  botonIndice.setAttribute('aria-label', abrir ? 'Cerrar índice' : 'Abrir índice');
  if (abrir) lista.querySelector('a')?.focus();
}

botonIndice.addEventListener('click', () => abrirIndice(indice.inert));
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !indice.inert) {
    abrirIndice(false);
    botonIndice.focus();
  }
});
lista.addEventListener('click', (evento) => {
  const enlace = evento.target.closest('a');
  if (!enlace) return;
  abrirIndice(false);
  const destino = document.getElementById(enlace.hash.slice(1));
  destino?.focus({ preventScroll: true });
});

const partes = mesas.map(({ alto, capitulos, recorte, margenFinal = 0 }) => {
  const parte = document.createElement('section');
  parte.className = 'tramo-lienzo';
  const altoVisible = alto - (recorte?.alto ?? 0) - margenFinal;
  parte.style.setProperty('--alto-mesa', altoVisible);

  for (const [id, nombre, y] of capitulos) {
    const ancla = ubicar(document.createElement('h2'), 0, y - ajusteVertical(recorte, y));
    ancla.className = 'ancla-lienzo';
    ancla.id = id;
    ancla.tabIndex = -1;
    ancla.textContent = nombre;
    parte.append(ancla);

    const item = document.createElement('li');
    const enlace = document.createElement('a');
    enlace.href = `#${id}`;
    enlace.textContent = nombre;
    item.append(enlace);
    lista.append(item);
  }

  historia.append(parte);
  return { parte, recorte, altoVisible, lineas: [], ruta: null, prision: null, hotel: null, ubicacion: null, despiece: null, versiones: [], graficosCierre: null, retrato: null, titulos: [], consecuencias: null, audio: null, fuga: null, origen: 0 };
});

function ajusteVertical(recorte, y) {
  return recorte && y >= recorte.desde ? recorte.alto : 0;
}

function compactarDibujo(svg, recorte, altoVisible) {
  const limite = svg.getBoundingClientRect().top;
  const unidad = svg.getBoundingClientRect().width / 1920;
  function desplazar(nodo) {
    if (nodo.matches('defs, [data-fondo-lienzo]')) return;
    const { top, bottom } = nodo.getBoundingClientRect();
    if ((top - limite) / unidad >= recorte.desde) {
      const grupo = document.createElementNS(svg.namespaceURI, 'g');
      grupo.setAttribute('transform', `translate(0 ${-recorte.alto})`);
      nodo.before(grupo);
      grupo.append(nodo);
    } else if ((bottom - limite) / unidad >= recorte.desde && nodo.localName === 'g') {
      [...nodo.children].forEach(desplazar);
    }
  }
  [...svg.children].forEach(desplazar);
  svg.setAttribute('viewBox', `0 0 1920 ${altoVisible}`);
  svg.querySelector('[data-fondo-lienzo]').setAttribute('height', altoVisible);
}

async function cargarMesa(mesa, numero) {
  const respuesta = await fetch(new URL(`mesa-${numero}.svg`, baseLienzo));
  if (!respuesta.ok) throw new Error(`No se pudo cargar la mesa ${numero}`);
  const documento = new DOMParser().parseFromString(await respuesta.text(), 'image/svg+xml');
  const svg = documento.documentElement;
  if (svg.localName !== 'svg') throw new Error(`La mesa ${numero} no es un SVG válido`);

  svg.querySelectorAll('[data-imagen]').forEach((imagen) => {
    imagen.setAttribute('href', new URL(imagen.dataset.imagen, baseLienzo).href);
  });
  svg.dataset.mesa = `mesa-${numero}`;
  if (mesa.recorte) {
    svg.style.height = `calc(var(--unidad-lienzo) * ${svg.viewBox.baseVal.height})`;
  }
  mesa.parte.prepend(svg);
  colocarReconstrucciones(svg, mesa.parte, mesa.recorte);
  mesa.lineas = prepararLineas(svg, mesa.parte);
  mesa.prision = prepararPrision(svg);
  mesa.fuga = prepararFuga(svg);
  mesa.hotel = prepararTequendama(svg);
  mesa.ubicacion = prepararUbicacion(svg);
  mesa.despiece = prepararDespiece(svg);
  mesa.graficosCierre = prepararGraficosCierre(svg);
  mesa.consecuencias = prepararConsecuencias(svg);
  const titulos = new Map();
  const marco = svg.getBoundingClientRect();
  for (const nodo of svg.querySelectorAll('[data-titulo-entrada]')) {
    const [clave, etapa] = nodo.dataset.tituloEntrada.split(' ').map(Number);
    if (!titulos.has(clave)) titulos.set(clave, { elementos: [], inicio: Infinity });
    const titulo = titulos.get(clave);
    titulo.elementos.push(nodo);
    if (etapa === 0) {
      const y = (nodo.getBoundingClientRect().top - marco.top) * 1920 / marco.width;
      titulo.inicio = Math.min(titulo.inicio, y);
    }
    nodo.style.setProperty('--demora-titulo', `${etapa * 340}ms`);
  }
  mesa.titulos = [...titulos.values()];
  const bloques = mesa.lineas.filter((linea) => linea.inicioBloque !== undefined);
  for (const bloque of bloques) titulos.get(bloque.indiceTitulo).linea = bloque;
  const portada = svg.querySelector('[data-retrato-portada]');
  if (portada) {
    const introduccion = svg.querySelector('[data-retrato-introduccion]');
    mesa.retrato = {
      portada, introduccion, imagen: svg.querySelector('[data-imagen-introduccion]'),
      inicio: portada.transform.baseVal.consolidate().matrix,
      fin: introduccion.transform.baseVal.consolidate().matrix,
    };
  }
  mesa.versiones = [...svg.querySelectorAll('[data-entrada-version]')].map((texto) => ({
    texto, inicio: Number(texto.dataset.entradaVersion), avance: -1,
  }));
  const camino = svg.querySelector('[data-ruta-catedral]');
  if (camino) {
    const { y, height } = camino.getBBox();
    const longitud = camino.getTotalLength();
    mesa.ruta = {
      camino, inicio: y, alto: height, longitud,
      salida: svg.querySelectorAll('[data-lugar-ruta="envigado"]'),
      llegada: svg.querySelectorAll('[data-lugar-ruta="catedral"]'),
    };
    camino.style.strokeDasharray = longitud;
    camino.style.strokeDashoffset = longitud;
    camino.style.visibility = 'hidden';
  }
  const icono = svg.querySelector('[data-reproducir]');
  mesa.audio = icono ? colocarAudio(mesa.parte, icono) : null;
  const botonAudio = mesa.audio?.boton;
  const portadaAudio = icono?.closest('[data-fija]');
  fijarPortadas(svg, portadaAudio, botonAudio, bloques, mesa.recorte);
  if (mesa.recorte) {
    for (const linea of mesa.lineas) linea.desplazamiento = ajusteVertical(mesa.recorte, linea.inicio);
    for (const titulo of mesa.titulos) titulo.inicio -= ajusteVertical(mesa.recorte, titulo.inicio);
    for (const paisaje of mesa.parte.querySelectorAll('.recorrido-paisaje-prision')) {
      const y = Number(paisaje.style.getPropertyValue('--inicio-paisaje'));
      paisaje.style.setProperty('--inicio-paisaje', y - ajusteVertical(mesa.recorte, y));
    }
    compactarDibujo(svg, mesa.recorte, mesa.altoVisible);
    svg.style.removeProperty('height');
  }
}

const revelarPortadas = new IntersectionObserver((entradas) => {
  for (const entrada of entradas) {
    if (entrada.isIntersecting) {
      entrada.target.classList.add('portada-visible');
    } else if (entrada.boundingClientRect.top >= (entrada.rootBounds?.bottom ?? window.innerHeight)) {
      entrada.target.classList.remove('portada-visible');
    }
  }
}, { rootMargin: '0px 0px -80px 0px' });

function fijarPortadas(svg, portadaAudio, botonAudio, bloques, recorte) {
  const espacioSVG = svg.namespaceURI;
  const capas = new Map();
  const definiciones = svg.querySelector('defs');
  for (const [indice, grupo] of [...svg.querySelectorAll('[data-fija]')].entries()) {
    const rango = grupo.dataset.fija;
    const [inicio, fin] = rango.split(' ').map(Number);
    if (!capas.has(rango)) {
      const recorrido = document.createElement('div');
      recorrido.className = 'recorrido-portada';
      const inicioVisible = inicio - ajusteVertical(recorte, inicio);
      const duracion = fin - ajusteVertical(recorte, fin) - inicioVisible;
      recorrido.style.setProperty('--inicio-portada', inicioVisible);
      recorrido.style.setProperty('--duracion-portada', duracion);
      const fija = document.createElement('div');
      fija.className = 'portada-fija';
      const bloque = bloques.find((linea) => linea.inicioBloque === inicio);
      if (bloque?.liberarCollage) {
        bloque.collage = fija;
        bloque.recorridoCollage = Math.max(0, duracion - 1080);
      } else if (bloque) {
        fija.classList.add('portada-en-flujo');
      }
      const ilustracion = document.createElementNS(espacioSVG, 'svg');
      ilustracion.setAttribute('viewBox', `0 ${inicio} 1920 1080`);
      ilustracion.setAttribute('aria-hidden', 'true');
      fija.append(ilustracion);
      recorrido.append(fija);
      svg.parentElement.append(recorrido);
      revelarPortadas.observe(recorrido);
      capas.set(rango, { fija, ilustracion });
    }
    const { fija, ilustracion } = capas.get(rango);
    grupo.id = `${svg.dataset.mesa}-portada-${indice}`;
    const copia = document.createElementNS(espacioSVG, 'use');
    copia.setAttribute('href', `#${grupo.id}`);
    definiciones.append(grupo);
    ilustracion.append(copia);
    if (grupo === portadaAudio && botonAudio) {
      botonAudio.style.marginTop = `calc(var(--unidad-lienzo) * ${-inicio})`;
      fija.append(botonAudio);
    }
  }
}

let escala = 1;
let cuadro = 0;

function actualizarLienzo() {
  cuadro = 0;
  actualizarCabecera();
  for (const { lineas, ruta, prision, hotel, ubicacion, despiece, versiones, graficosCierre, retrato, titulos, consecuencias, audio, fuga, origen, recorte } of partes) {
    const posicion = (window.scrollY - origen) / escala;
    const altoVentana = window.innerHeight / escala;
    const entrada = posicion + altoVentana * 0.78;
    if (retrato) moverRetrato(retrato, posicion);
    if (consecuencias) animarConsecuencias(consecuencias, entrada + (recorte?.alto ?? 0), movimientoReducido.matches);
    animarLineas(lineas, entrada, movimientoReducido.matches, posicion + altoVentana);
    for (const linea of lineas) {
      if (!linea.collage) continue;
      const liberar = linea.bloqueCompleto && !movimientoReducido.matches;
      if (liberar === linea.collageLiberado) continue;
      linea.collageLiberado = liberar;
      const avance = liberar ? Math.min(linea.recorridoCollage, Math.max(0, posicion + (linea.desplazamiento ?? 0) - linea.inicioBloque)) : 0;
      linea.collage.style.setProperty('--avance-liberado', avance);
      linea.collage.classList.toggle('portada-en-flujo', liberar);
    }
    for (const titulo of titulos) {
      const visible = movimientoReducido.matches || titulo.linea?.bloqueCompleto || entrada >= titulo.inicio - 40;
      if (titulo.visible === visible) continue;
      titulo.visible = visible;
      for (const nodo of titulo.elementos) nodo.classList.toggle('titulo-entrada-visible', visible);
    }
    if (ruta) actualizarRuta(ruta, posicion + (recorte?.alto ?? 0), altoVentana);
    if (fuga) animarFuga(fuga, entrada, movimientoReducido.matches);
    if (prision) animarPrision(prision, posicion + (recorte?.alto ?? 0), altoVentana, movimientoReducido.matches);
    if (hotel) animarTequendama(hotel, entrada, movimientoReducido.matches);
    if (ubicacion) animarUbicacion(ubicacion, posicion, altoVentana, movimientoReducido.matches);
    if (audio) {
      const centro = posicion + altoVentana * 0.5;
      audio.actualizar(centro >= INICIO_AUDIO_SENAL && centro < FIN_AUDIO_SENAL);
    }
    if (graficosCierre) animarGraficosCierre(graficosCierre, posicion, altoVentana, movimientoReducido.matches);
    if (despiece) animarDespiece(despiece, posicion, movimientoReducido.matches, altoVentana);
    for (const version of versiones) {
      const avance = movimientoReducido.matches ? 1
        : Math.max(0, Math.min(1, (entrada - version.inicio) / 105));
      if (version.avance === avance) continue;
      version.avance = avance;
      version.texto.style.visibility = avance > 0 ? '' : 'hidden';
      if (version.texto.hasAttribute('data-barrido-titulo')) {
        version.texto.style.clipPath = avance === 1 ? '' : `inset(-2px ${(1 - avance) * 100}% -2px -2px) fill-box`;
      } else {
        version.texto.style.opacity = avance;
        version.texto.style.translate = `0 ${(1 - avance) * 28}px`;
      }
    }
  }
}

function moverRetrato(retrato, posicion) {
  const reducido = movimientoReducido.matches;
  const avance = reducido ? 1 : Math.max(0, Math.min(1, posicion / 1080));
  if (avance === retrato.avance && reducido === retrato.reducido) return;
  retrato.avance = avance;
  retrato.reducido = reducido;
  const { portada, introduccion, imagen, inicio, fin } = retrato;
  const lateral = avance * avance * (3 - 2 * avance);
  const x = inicio.e + (fin.e - inicio.e) * lateral;
  const y = inicio.f + (fin.f - inicio.f) * avance;
  const fundido = Math.max(0, Math.min(1, (avance - 0.72) / 0.28));
  portada.style.visibility = reducido ? '' : 'hidden';
  imagen.style.opacity = fundido;
  introduccion.style.opacity = 1 - fundido;
  introduccion.setAttribute('transform', `translate(${x} ${y}) scale(${fin.a})`);
}

function actualizarRuta(ruta, posicion, altoVentana) {
  const inicio = ruta.inicio - altoVentana * 0.38;
  const recorrido = Math.min(ruta.alto * 0.62, altoVentana * 0.42);
  const fase = (valor) => Math.min(1, Math.max(0, valor));
  const avance = movimientoReducido.matches ? 1 : fase((posicion - inicio) / recorrido);
  if (ruta.anterior === avance) return;
  ruta.anterior = avance;

  const inicioTrazo = 0.19;
  const finTrazo = 0.81;
  const trazo = fase((avance - inicioTrazo) / (finTrazo - inicioTrazo));
  ruta.camino.style.visibility = trazo > 0 ? '' : 'hidden';
  ruta.camino.style.strokeDashoffset = (1 - trazo) * ruta.longitud;
  for (const nodo of ruta.salida) nodo.style.opacity = fase(avance / 0.15);
  for (const nodo of ruta.llegada) nodo.style.opacity = Number(trazo === 1);
}

function programarActualizacion() {
  if (!cuadro) cuadro = requestAnimationFrame(actualizarLienzo);
}

function medirLienzo() {
  escala = historia.clientWidth / 1920;
  for (const mesa of partes) {
    mesa.origen = mesa.parte.getBoundingClientRect().top + window.scrollY;
  }
  programarActualizacion();
}

new ResizeObserver(medirLienzo).observe(historia);
window.addEventListener('scroll', programarActualizacion, { passive: true });
movimientoReducido.addEventListener('change', programarActualizacion);
medirLienzo();

function cargarParte(mesa) {
  cargarMesa(mesa, partes.indexOf(mesa) + 1).then(programarActualizacion).catch((error) => {
    const aviso = document.createElement('p');
    aviso.className = 'error-lienzo';
    aviso.textContent = 'Esta parte de la historia no se pudo cargar.';
    mesa.parte.prepend(aviso);
    console.error(error);
  });
}

const cargarAlAcercarse = new IntersectionObserver((entradas, observador) => {
  for (const entrada of entradas) {
    if (!entrada.isIntersecting) continue;
    observador.unobserve(entrada.target);
    cargarParte(partes.find(({ parte }) => parte === entrada.target));
  }
}, { rootMargin: '2000px 0px' });
partes.forEach(({ parte }) => cargarAlAcercarse.observe(parte));

function colocarAudio(parte, icono) {
  const { x, y, width, height } = icono.getBBox();
  const lado = Math.max(width, height) + 60;
  const boton = ubicar(document.createElement('button'), x + (width - lado) / 2, y + (height - lado) / 2);
  boton.type = 'button';
  boton.className = 'audio-senal';
  boton.style.setProperty('--lado-audio', lado);
  boton.setAttribute('aria-label', 'Escuchar la grabación de la última llamada');
  boton.setAttribute('aria-pressed', 'false');
  icono.setAttribute('aria-hidden', 'true');
  icono.removeAttribute('tabindex');

  const audio = document.createElement('audio');
  audio.preload = 'metadata';
  audio.src = `${import.meta.env.BASE_URL}audio/ubicacion-exacta.mp3`;
  const aviso = document.createElement('span');
  aviso.className = 'aviso-audio';
  aviso.setAttribute('role', 'status');
  boton.append(aviso);
  parte.append(audio, boton);

  let activo = false;

  function reproducir(automatico) {
    aviso.textContent = '';
    audio.play().catch((error) => {
      if (error.name === 'AbortError' || (automatico && !activo)) return;
      aviso.textContent = error.name === 'NotAllowedError'
        ? 'Tocá el parlante para escuchar el audio.'
        : 'El audio no se pudo reproducir. Volvé a intentar.';
    });
  }

  boton.addEventListener('click', () => {
    if (audio.paused) reproducir(false);
    else audio.pause();
  });
  for (const evento of ['playing', 'pause', 'ended']) {
    audio.addEventListener(evento, () => {
      boton.setAttribute('aria-pressed', String(!audio.paused));
    });
  }
  return {
    boton,
    actualizar(dentro) {
      if (dentro === activo && (dentro || audio.paused)) return;
      activo = dentro;
      if (activo) {
        reproducir(true);
      } else {
        audio.pause();
        audio.currentTime = 0;
        aviso.textContent = '';
      }
    },
  };
}

function colocarReconstrucciones(svg, parte, recorte) {
  const eventos = [...svg.querySelectorAll('[data-evento]')];
  eventos.sort((a, b) => a.getBBox().y - b.getBBox().y);
  for (const texto of eventos) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'reconstruccion-lienzo';
    control.dataset.reconstruccion = texto.dataset.evento;
    control.setAttribute('aria-haspopup', 'dialog');
    control.textContent = `Ver cómo ocurrió el ${texto.dataset.tipo}`;

    const contenido = contenidoDelHito(texto);
    function ubicarDebajoDelTexto() {
      const fin = Math.max(...contenido.map((pieza) => limitesDelTexto(pieza).fin));
      ubicar(control, 1100, fin + 26 - ajusteVertical(recorte, fin));
    }

    ubicarDebajoDelTexto();
    parte.append(control);
    document.fonts.ready.then(ubicarDebajoDelTexto);
  }
}

let abrirReconstruccion;
historia.addEventListener('click', (evento) => {
  const control = evento.target.closest('[data-reconstruccion]');
  if (!control) return;
  abrirReconstruccion ??= prepararReconstrucciones(movimientoReducido);
  abrirReconstruccion(control.dataset.reconstruccion);
});

document.documentElement.classList.add('listo');
if (location.hash) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
  referenciaCabecera = Math.max(0, window.scrollY);
}
