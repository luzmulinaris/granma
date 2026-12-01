import datos from '../data/v03.json';
import { ROJO, url } from './ui.js';
import { plano } from './plano.js';
import { PIEZAS } from '../nucleos/11-senal.js';
import { animaCapasV03, capasSecuenciaV03, fotogramasV03 } from './movimientos-v03.js';

const escapar = (texto) => texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const secuencias = {
  lara: [1, 2, 3, 4],
  cano: [5, 6, 7, 8, 9, 10],
  galan: [11, 12, 13],
  espectador: [14, 15],
  avianca: [16, 17],
  das: [18, 19],
};

const crimenes = ['lara', 'cano', 'galan', 'espectador', 'avianca', 'das'];

function textosV03(pagina, fragmentos = datos.textos[pagina]) {
  const textos = fragmentos.filter(([, x, y]) => !(pagina === 1 && y > 600) && !(pagina === 14 && x >= 990) && !(pagina === 19 && x >= 984)).map(([texto, x, y, size, fuente, color, angulo]) => {
    const familia = fuente.startsWith('KarminaSans') ? 'sans' : fuente.startsWith('Karmina') ? 'serif' : 'titulo';
    const peso = fuente.includes('SemiBold') ? 600 : fuente.includes('Bold') ? 700 : fuente.includes('Medium') ? 500 : 400;
    const rotulo = size >= 60;
    const fecha = !rotulo && size >= 34 && /[0-9]{4}/.test(texto);
    const esTitulo = rotulo && (color === '#ffffff' || peso >= 700);
    const radio = pagina === 36 ? PIEZAS.findIndex(([nombre]) => nombre === texto.trim()) : -1;
    const anotacion = datos.anotaciones?.[pagina]?.findIndex(cajas => cajas.some(([x0,y0,x1,y1]) =>
      x >= x0 && x < x1 && y > y0 && y < y1)) ?? -1;
    const retrato = pagina === 23 && y >= 813 ? Math.floor((x - 120) / 341) :
      pagina === 29 && y > 480 ? Math.round((y - 506) / 145) : -1;
    const grupo = anotacion >= 0 ? `anotacion-${pagina}-${anotacion}` : retrato >= 0 ? `grupo-${pagina}-${retrato}` : radio >= 0 ? `radio-texto-${radio}` : esTitulo ? 'titulo-v03' : fecha ? 'hito-v03' : '';
    const textoSvg = `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${peso}"
      class="v03-fuente-${familia}" transform="rotate(${angulo} ${x} ${y})"${fuente.includes('Italic') ? ' font-style="italic"' : ''}
      xml:space="preserve">${escapar(texto)}</text>`;
    const tarjeta = radio < 0 ? null : datos.tarjetasRadio?.find(([x0, y0, x1, y1]) =>
      x >= x0 && x < x1 && y > y0 && y < y1);
    const placa = esTitulo ? datos.placas?.[pagina]?.find(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y <= y1) : null;
    const fondo = placa ? `<rect x="${placa[0]}" y="${placa[1]}" width="${placa[2] - placa[0]}" height="${placa[3] - placa[1]}" fill="#080808"></rect>` : tarjeta ? `<rect x="${tarjeta[0]}" y="${tarjeta[1]}" width="${tarjeta[2] - tarjeta[0]}"
        height="${tarjeta[3] - tarjeta[1]}" fill="#d6d7da" stroke="#d91403"></rect>` : '';
    return grupo ? `<g data-g="${grupo}">${radio >= 0 ? datos.guiasRadio[radio] : ''}${fondo}${textoSvg}</g>` : textoSvg;
  }).join('');
  return `<svg class="v03-textos${pagina === 36 ? ' radio-rotulos-v03' : ''}" viewBox="0 0 1920 1080" aria-hidden="true">${pagina === 1 ? '<rect x="104.755" y="478.091" width="874.54" height="119.80" fill="#d91403"></rect>' : ''}
    ${textos}</svg>`;
}

function sectoresV03() {
  return `<svg class="v03-sectores" viewBox="0 0 1920 1080" aria-hidden="true">
    <g fill="none" stroke="#3d3d3d" stroke-opacity=".55" stroke-dasharray="2 5">
      ${[126, 219, 309, 399].map(r => `<circle cx="1470" cy="616" r="${r}"></circle>`).join('')}
    </g>${datos.sectores.map(atributos =>
    `<g data-g="sector-v03"><path ${Object.entries(atributos).map(([clave, valor]) =>
      `${clave}="${escapar(valor)}"`).join(' ')}></path></g>`).join('')}</svg>`;
}

function cuadro(tipo, pagina, contenido = '', escena) {
  const prefijo = tipo === 'relato' ? 'relato' : 'secuencia';
  const imagen = url(`img/v03/${prefijo}-${pagina}.webp`);
  const fondo = tipo === 'secuencias'
    ? ` style="--fondo-secuencia:url('${new URL(imagen, document.baseURI).href}')"` : '';
  return `<div class="cuadro-v03" data-g="pagina-${escena?.id ?? pagina}"${fondo}>
    ${pagina === 20 && tipo === 'relato' ? `<div class="paisaje-catedral-v03" style="--paisaje-catedral:url('${url('img/v03/paisaje-catedral.webp')}')"></div>` : ''}
    ${escena ? '' : `<img src="${imagen}" alt=""
      width="1920" height="1080" ${pagina !== 1 && tipo === 'relato' ? 'loading="lazy"' : ''} decoding="async">`}
    <p class="v03-lectura">${escapar(escena?.lectura ?? datos[tipo][pagina])}</p>
    ${contenido}
    ${tipo === 'relato' ? textosV03(pagina, escena?.textos) : ''}
    ${tipo === 'relato' && pagina === 1 ? '<p class="bajada-portada-v03">El narcotraficante más poderoso y temido de la historia</p>' : ''}
  </div>`;
}

function botonCrimen(pagina) {
  const i = pagina - 8;
  if (!crimenes[i]) return '';
  const tipo = i < 3 ? 'asesinato' : 'atentado';
  return `<button class="boton-reconstruccion boton-reconstruccion--v03" type="button"
    data-reconstruccion="${crimenes[i]}" aria-haspopup="dialog">Ver cómo ocurrió el ${tipo}</button>`;
}

function capaHotel(pagina) {
  const [x, y, x2, y2] = datos.hotel[pagina];
  const fachada = pagina === 31;
  const parte = fachada ? 'fachada' : 'interior';
  const conexiones = fachada ? `
    <path d="M960 542.31 1009.89 481.25H1438.73 M977 674.35 1076.91 542.31H1438.73"/>
    <rect x="1424.19" y="466.71" width="29.08" height="29.08"/>
    <rect x="1424.19" y="527.77" width="29.08" height="29.08"/>`
    : `<path d="M946 688 1032.25 573.86H1222.94"/>
       <rect x="1208.40" y="559.32" width="29.08" height="29.08"/>`;
  const tarjetas = fachada ? [[756.6, 517.2, 223.1, 50.3], [743.1, 649.2, 250, 50.3]]
    : [[730.4, 688.1, 249.9, 84.9]];
  return `<img class="abs hotel-v03" data-g="hotel-${parte}" src="${url(`img/v03/hotel-${parte}.webp`)}" alt=""
    style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
    <svg class="hotel-conexiones-v03" aria-hidden="true" viewBox="0 0 1920 1080">${conexiones}
      ${tarjetas.map(([x, y, ancho, alto]) => `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}"
        style="fill:#d6d7da;stroke:#d91403"></rect>`).join('')}</svg>`;
}

function capasRelato(pagina) {
  if (pagina === 31 || pagina === 32) return capaHotel(pagina);
  if (pagina === 14) return sectoresV03() + `<img class="abs grafico-v03 etiquetas-grafico-v03"
    src="${url('img/v03/etiquetas-grafico.svg')}" alt="">`;
  if (pagina === 19) return `<div class="mapa-catedral-v03"><img data-g="mapa-catedral-v03"
    src="${url('img/v03/mapa-catedral.webp')}" alt="Mapa del recorrido de Envigado a La Catedral"></div>`;
  const graficos = (datos.graficos[pagina] ?? []).map(([nombre, [x, y, x2, y2]]) =>
    `<img class="abs grafico-v03" data-g="${nombre}" src="${url(`img/v03/${nombre}.webp`)}" alt=""
      style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">`).join('');
  const anotaciones = (datos.anotaciones?.[pagina] ?? []).map((_, i) =>
    `<img class="abs grafico-v03 anotacion-v03" data-g="anotacion-${pagina}-${i}"
      src="${url(`img/v03/anotacion-${pagina}-${i}.svg`)}" alt="">`).join('');
  const mapa = [33, 34].includes(pagina) ? `<div class="plano-exacto-v03 plano-pistas-v03">${plano()}</div>` : '';
  const circulo = pagina === 20 ? '<span class="circulo-habitacion-v03" data-g="circulo-habitacion"></span>' : '';
  if (pagina !== 36) return graficos + mapa + anotaciones + circulo + hitoRelato(pagina);
  const [x, y, x2, y2] = datos.radio;
  return `<div class="abs radio-v03" style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
    ${PIEZAS.map(([nombre, poligono]) => `<span data-g="radio-pieza-v03" role="img" aria-label="${nombre}"
      style="background-image:url(${url('img/v03/radio.webp')});clip-path:polygon(${poligono.map(([px, py]) => `${px}% ${py}%`).join(',')})"></span>`).join('')}
    <img src="${url('img/v03/radio.webp')}" data-g="radio-completa-v03" alt="">
  </div>`;
}

function hitoRelato(pagina, escena = pagina) {
  const hitos = (datos.timeline?.[pagina] ?? []).map(([tipo, x, y, x2, y2]) =>
    `<span class="v03-hito v03-hito--${tipo}" data-g="hito-${tipo}-${escena}" aria-hidden="true"
       style="left:${tipo === 'linea' ? x - 2 : x}px;top:${Math.max(0, y)}px;width:${tipo === 'linea' ? 4 : x2 - x}px;height:${Math.min(1080, y2) - Math.max(0, y)}px"></span>`).join('');
  const fecha = datos.fechas[pagina];
  const rotulo = fecha ? `<span class="v03-fecha" data-g="hito-v03" aria-hidden="true" style="left:${fecha[1]}px;top:${fecha[2]}px">${escapar(fecha[0])}</span>` : '';
  return rotulo + hitos;
}

const ubicacionExacta = 'ubicacion-exacta';

function cuadroUbicacionExacta() {
  const textos = datos.textos[35].filter(([, x]) => x >= 880);
  const lectura = [...textos.map(([texto]) => texto), datos.fechas[35][0]].join(' ');
  const mapa = `<div class="plano-exacto-v03" data-g="plano-exacto-v03" role="img"
    aria-label="Plano de las manzanas donde los puntos posibles se reducen a la ubicación exacta">${plano()}</div>`;
  return cuadro('relato', 35, mapa + hitoRelato(35, ubicacionExacta),
    { id: ubicacionExacta, textos, lectura });
}

function controlAudio() {
  return `<audio data-g="audio-senal" src="${url('audio/ubicacion-exacta.mp3')}" preload="auto"></audio>`;
}

function armarAudio(k, fin) {
  const [audio] = k.$('audio-senal');
  const escena = audio.closest('.cuadro-v03');
  const panel = escena.closest('.pin');
  const reproducir = () => audio.play().catch(() => {});
  escena.addEventListener('click', () => {
    if (!visible) return;
    if (audio.paused) reproducir();
    else audio.pause();
  });

  let visible = false;
  function sincronizar() {
    const { top, height } = k.root.getBoundingClientRect();
    const recorrido = height - (panel.offsetHeight || window.innerHeight);
    const salida = recorrido * fin / k.tl.duration();
    const siguiente = top <= 0 && -top < salida;
    if (visible === siguiente) return;
    visible = siguiente;
    if (!visible) {
      audio.pause();
      return;
    }
    audio.currentTime = 0;
    if (!document.hidden) reproducir();
  }
  window.addEventListener('scroll', sincronizar, { passive: true });
  window.addEventListener('resize', sincronizar);
  requestAnimationFrame(sincronizar);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
    else sincronizar();
  });
}

function transiciones(k, paginas, intervalo, duracion) {
  paginas.slice(1).forEach((pagina, i) => {
    const tiempo = typeof intervalo === 'number' ? intervalo * (i + 1) : intervalo[i + 1];
    k.entra(`pagina-${pagina}`, tiempo, {}, { dur: duracion, ease: 'sine.inOut' });
    if (k.root.classList.contains('nucleo-v03')) {
      k.sale(`pagina-${paginas[i]}`, tiempo, {}, { dur: duracion, ease: 'sine.inOut' });
    } else {
      k.tl.set(k.$(`pagina-${paginas[i]}`), { autoAlpha: 0 }, tiempo + duracion);
    }
  });
}

const capitulos = [
  ['portada', 'Portada', 1, 2],
  ['poder', 'Escobar queda expuesto', 3, 5],
  ['confrontacion', 'Violencia para frenar la extradición', 6, 13],
  ['consecuencias', 'Las consecuencias de los atentados', 14, 14],
  ['entrega', 'Acuerdo de entrega con el gobierno', 15, 17],
  ['catedral', 'Su prisión a medida: La Catedral', 18, 23],
  ['acuerdo', 'Las condiciones no se cumplen', 24, 25],
  ['fuga', 'De vuelta a la clandestinidad', 26, 27],
  ['bloque', 'Formación del Bloque de Búsqueda', 28, 29],
  ['tequendama', 'La familia de Escobar en Tequendama', 30, 32],
  ['ubicacion', 'Acercamiento a la ubicación', 33, 34],
  ['senal', 'Ubicación exacta', 35, 36],
  ['operativo', 'La búsqueda llega a su fin', 37, 39],
];

const intervalo = 1.55;
const fundido = 0.48;

export const NUCLEOS_V03 = capitulos.map(([id, nombre, primera, ultima]) => {
  const paginas = id === 'senal' ? [35, ubicacionExacta, 36]
    : Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i).filter(pagina => pagina !== 21);
  const pasosBase = Math.max(1, paginas.length * intervalo - 0.4);
  const tiempos = id === 'catedral' ? [0, 1.55, 3.45, 5.45, 7.40] : intervalo;
  const pasos = id === 'catedral' ? 9 : id === 'bloque' ? 3.55 : id === 'senal' ? 4.1 + intervalo : id === 'operativo' ? pasosBase + 1.5 : pasosBase;
  return {
    id,
    nombre,
    pasos,
    html() {
      const cuadros = paginas.map(pagina => pagina === ubicacionExacta ? cuadroUbicacionExacta() : cuadro('relato', pagina,
        botonCrimen(pagina) + capasRelato(pagina) + (pagina === 35 ? controlAudio() : ''))).join('');
      if (id !== 'portada') return cuadros;
      const [x, y, x2, y2] = datos.portada[0];
      return `<h1 class="v03-lectura">La caída de Pablo Escobar</h1>${cuadros}
        <img class="escobar-portada-v03" data-g="escobar-portada" src="${url('img/v03/escobar-portada.webp')}"
          width="${x2 - x}" height="${y2 - y}" alt="Pablo Escobar"
          style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
        <svg class="abs capa flecha-portada-v03" viewBox="0 0 1920 1080" width="1920" height="1080" aria-hidden="true">
          <g transform="translate(118.1 -110)" data-g="flecha-portada">
            <g fill="none" stroke="${ROJO}" stroke-width="8">
              <line x1="841.9" y1="1085.9" x2="841.9" y2="1124"/>
              <polyline points="852.6,1116.4 841.9,1128 831.2,1116.4"/>
            </g>
          </g>
        </svg>`;
    },
    build(k) {
      transiciones(k, paginas, tiempos, id === 'catedral' ? 0.21 : fundido);
      const inicioDe = i => typeof tiempos === 'number' ? i * tiempos : tiempos[i];
      if (id === 'portada') {
        k.sale('flecha-portada', 1.10, {}, { dur: 0.36, ease: 'sine.inOut' });
        const [[x, y], [destinoX, destinoY]] = datos.portada;
        k.tl.to(k.$('escobar-portada'), {
          x: destinoX - x, y: destinoY - y, duration: 1.05, ease: 'sine.inOut',
        }, 1.10);
      }
      const titulosVistos = new Set();
      paginas.forEach((pagina, i) => {
        const inicio = inicioDe(i);
        k.crece(`hito-linea-${pagina}`, inicio + 0.04, 'top', { dur: 0.46 });
        k.entra(`hito-punto-${pagina}`, inicio + 0.24, { scale: 0 }, { dur: 0.22 });
        const titulos = k.$('titulo-v03').filter(el => el.closest('.cuadro-v03').dataset.g === `pagina-${pagina}`);
        const firma = titulos.map(el => el.textContent.trim()).join(' ');
        if (pagina !== 1 && firma && !titulosVistos.has(firma)) {
          k.barre(titulos, inicio + 0.06, 'izq', { dur: 0.46, stagger: 0.07 });
          titulosVistos.add(firma);
        }
        k.entra(k.$('hito-v03').filter(el => el.closest('.cuadro-v03').dataset.g === `pagina-${pagina}`),
          inicio + 0.24, { x: -18 }, { dur: 0.34 });
      });
      if (id === 'consecuencias') k.entra('sector-v03', 0.08, {}, { dur: 0.25, stagger: 0.065 });
      if (id === 'catedral') {
        k.tl.to(k.$('mapa-catedral-v03'), {
          scale: 7, transformOrigin: '32% 85%', duration: 0.42, ease: 'power2.in',
        }, 3.07);
        k.entra('circulo-habitacion', 4.68, { scale: 0.82 }, { dur: 0.24 });
        const [exterior] = k.$('pagina-20');
        k.tl.to(exterior.querySelector(':scope > img'), {
          scale: 2.3, transformOrigin: '55% 28%', duration: 0.44, ease: 'power2.in',
        }, 5.12);
        k.sale('anotacion-20-0 anotacion-20-1 anotacion-20-2 anotacion-20-3 circulo-habitacion', 5.11,
          {}, { dur: 0.22 });
      }
      for (const pagina of [20, 22, 27]) {
        const indice = paginas.indexOf(pagina);
        if (indice < 0) continue;
        datos.anotaciones[pagina].forEach((_, i) => {
          k.entra(`anotacion-${pagina}-${i}`, inicioDe(indice) + 0.31 + i * (pagina === 27 ? 0.31 : 0.25),
            {}, { dur: 0.23 });
        });
      }
      if (id === 'tequendama') {
        k.tl.to(k.$('hotel-fachada'), { scale: 1.14, x: -26, y: -20, duration: 0.77, ease: 'sine.inOut' }, 2.88);
        k.tl.fromTo(k.$('hotel-interior'), { scale: 0.9, x: 42, y: 18 }, {
          scale: 1, x: 0, y: 0, duration: 0.70, ease: 'sine.inOut',
        }, 2 * intervalo);
      }
      if (id === 'catedral') {
        for (let i = 0; i < 5; i++) k.entra(`grupo-23-${i}`, inicioDe(4) + 0.35 + i * 0.15, {}, { dur: 0.24 });
      }
      if (id === 'bloque') {
        for (let i = 0; i < 4; i++) {
          k.entra(`retrato-29-${i}`, intervalo + 0.27 + i * 0.08, {}, { dur: 0.24 });
          k.barre(`flecha-29-${i}`, intervalo + 0.75 + i * 0.08, 'izq', { dur: 0.24 });
          k.entra(`grupo-29-${i}`, intervalo + 1.19 + i * 0.08, {}, { dur: 0.24 });
        }
      }
      if (id === 'ubicacion') {
        const [manzanas] = k.$('pagina-33');
        const [puntos] = k.$('pagina-34');
        k.oculta(manzanas.querySelectorAll('[data-g="velo"], [data-g="orbita"], [data-g~="pt"]'));
        k.oculta(k.$('onda'));
        k.entra(manzanas.querySelectorAll('[data-g="hit"]'), 0.36, {}, { dur: 0.24, stagger: 0.055 });
        k.entra(puntos.querySelectorAll('[data-g="velo"], [data-g="orbita"]'), intervalo + 0.24, {}, { dur: 0.24 });
        k.entra(puntos.querySelectorAll('[data-g~="pt"]'), intervalo + 0.53, {}, { dur: 0.17, stagger: 0.046 });
      }
      if (id === 'operativo') {
        for (let i = 1; i <= 3; i++) {
          k.entra(`version-${i}`, intervalo + 0.25 + (i - 1) * 0.34, { y: 14 }, { dur: 0.30 });
          k.barre(`barra-${i}`, 2 * intervalo + 0.52 + (i - 1) * 0.43, 'izq',
            { dur: 0.52, ease: 'sine.out' });
        }
        k.entra('total-operativo', 2 * intervalo + 0.32, { y: 15 }, { dur: 0.36 });
        k.barre('linea-cierre', 2 * intervalo + 1.96, 'izq', { dur: 0.36 });
      }
      if (id === 'senal') {
        armarAudio(k, intervalo);
        k.entra('plano-exacto-v03', intervalo + 0.15, { y: 22 }, { dur: 0.32 });
        k.origen('resto exacto onda');
        k.sale('resto', intervalo + 0.52, { scale: 0 }, { dur: 0.18, stagger: 0.035 });
        k.tl.to(k.$('exacto'), { keyframes: { scale: [1, 1.25, 1, 1.25, 1], opacity: [1, 0.25, 1, 0.25, 1] }, duration: 0.48 }, intervalo + 1.05);
        k.oculta('onda');
        k.$('radio-pieza-v03').forEach((pieza, i) => {
          const inicio = 1.75 + intervalo + i * 0.105;
          k.entra(pieza, inicio, { y: -32 }, { dur: 0.3 });
          k.entra(`radio-texto-${i}`, inicio, {}, { dur: 0.3 });
        });
        k.entra('radio-completa-v03', 3.56 + intervalo, {}, { dur: 0.18 });
        k.sale('radio-pieza-v03', 3.74 + intervalo, {}, { dur: 0.1 });
      }
    },
  };
});

export function htmlSecuenciaV03(nombre) {
  const cuadros = secuencias[nombre].map(pagina => cuadro('secuencias', pagina)).join('');
  return `<div class="secuencia-v03" data-g="secuencia-v03">${cuadros}${capasSecuenciaV03(nombre)}</div>`;
}

export function animaSecuenciaV03(k, nombre) {
  const paginas = secuencias[nombre];
  transiciones(k, paginas, fotogramasV03(nombre), 0.38);
  k.tl.set({}, {}, animaCapasV03(k, nombre));
}
