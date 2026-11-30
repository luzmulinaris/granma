import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
  const textos = fragmentos.map(([texto, x, y, size, fuente, color, angulo]) => {
    const familia = fuente.startsWith('KarminaSans') ? 'sans' : fuente.startsWith('Karmina') ? 'serif' : 'titulo';
    const peso = fuente.includes('SemiBold') ? 600 : fuente.includes('Bold') ? 700 : fuente.includes('Medium') ? 500 : 400;
    const rotulo = size >= 60;
    const fecha = !rotulo && size >= 34 && /[0-9]{4}/.test(texto);
    const esTitulo = rotulo && (color === '#ffffff' || peso >= 700);
    const radio = pagina === 36 ? PIEZAS.findIndex(([nombre]) => nombre === texto.trim()) : -1;
    const retrato = pagina === 23 && y >= 813 ? Math.floor((x - 120) / 341) :
      pagina === 29 && y > 480 ? Math.round((y - 506) / 145) : -1;
    const grupo = retrato >= 0 ? `grupo-${pagina}-${retrato}` : radio >= 0 ? `radio-texto-${radio}` : esTitulo ? 'titulo-v03' : fecha ? 'hito-v03' : '';
    const textoSvg = `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${peso}"
      class="v03-fuente-${familia}" transform="rotate(${angulo} ${x} ${y})"${fuente.includes('Italic') ? ' font-style="italic"' : ''}
      xml:space="preserve">${escapar(texto)}</text>`;
    const tarjeta = radio < 0 ? null : datos.tarjetasRadio?.find(([x0, y0, x1, y1]) =>
      x >= x0 && x < x1 && y > y0 && y < y1);
    const placa = esTitulo ? datos.placas?.[pagina]?.find(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y <= y1) : null;
    const fondo = placa ? `<rect x="${placa[0]}" y="${placa[1]}" width="${placa[2] - placa[0]}" height="${placa[3] - placa[1]}" fill="#080808"></rect>` : tarjeta ? `<rect x="${tarjeta[0]}" y="${tarjeta[1]}" width="${tarjeta[2] - tarjeta[0]}"
        height="${tarjeta[3] - tarjeta[1]}" fill="#d6d7da" stroke="#d91403"></rect>` : '';
    return grupo ? `<g data-g="${grupo}">${fondo}${textoSvg}</g>` : textoSvg;
  }).join('');
  return `<svg class="v03-textos" viewBox="0 0 1920 1080" aria-hidden="true">${textos}</svg>`;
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
  const fondo = new URL(url(`img/v03/${tipo === 'relato' ? 'fondo' : prefijo + '-' + pagina}.webp`), document.baseURI);
  return `<div class="cuadro-v03" data-g="pagina-${escena?.id ?? pagina}" style="--fondo-cuadro:url('${fondo.href.replaceAll("'", "%27")}')">
    <span class="v03-bordes v03-bordes--horizontal" aria-hidden="true"></span>
    <span class="v03-bordes v03-bordes--vertical" aria-hidden="true"></span>
    <img src="${url(`img/v03/${escena ? 'fondo' : prefijo + '-' + pagina}.webp`)}" alt=""
      width="1920" height="1080" ${pagina !== 1 && tipo === 'relato' ? 'loading="lazy"' : ''} decoding="async">
    <p class="v03-lectura">${escapar(escena?.lectura ?? datos[tipo][pagina])}</p>
    ${contenido}
    ${tipo === 'relato' ? textosV03(pagina, escena?.textos) : ''}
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
  if (pagina === 14) return sectoresV03();
  const graficos = (datos.graficos[pagina] ?? []).map(([nombre, [x, y, x2, y2]]) =>
    `<img class="abs grafico-v03" data-g="${nombre}" src="${url(`img/v03/${nombre}.webp`)}" alt=""
      style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">`).join('');
  const puntos = pagina === 34 ? datos.puntos.map(([x, y]) =>
    `<span class="punto-v03" data-g="punto-ubicacion-v03" aria-hidden="true" style="left:${x}px;top:${y}px"></span>`).join('') : '';
  if (pagina !== 36) return graficos + puntos + hitoRelato(pagina);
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
  return `<div data-g="audio-senal">
    <button class="audio-v03" type="button" aria-label="Reproducir la narración de la declaración"><span aria-hidden="true">Ⅱ</span></button>
    <audio src="${url('audio/ubicacion-exacta.mp3')}" preload="none"></audio>
    <span class="audio-v03__estado" role="status"></span>
  </div>`;
}

function armarAudio(k, fin) {
  const [control] = k.$('audio-senal');
  const audio = control.querySelector('audio');
  const boton = control.querySelector('button');
  const estado = control.querySelector('[role="status"]');
  const actualizar = () => {
    const reproduciendo = !audio.paused && !audio.ended;
    boton.classList.toggle('reproduciendo', reproduciendo);
    boton.setAttribute('aria-label', reproduciendo
      ? 'Pausar la narración de la declaración'
      : 'Reproducir la narración de la declaración');
  };
  for (const evento of ['play', 'pause', 'ended']) audio.addEventListener(evento, actualizar);
  const reproducir = async (automatico) => {
    estado.textContent = '';
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== 'AbortError' && !automatico) estado.textContent = 'No se pudo reproducir el audio.';
    }
  };
  boton.addEventListener('click', () => audio.paused ? reproducir(false) : audio.pause());

  let visible = false;
  function sincronizar() {
    const siguiente = k.tl.scrollTrigger.isActive && k.tl.time() < fin && !document.hidden;
    if (visible === siguiente) return;
    visible = siguiente;
    if (visible && !audio.ended) reproducir(true);
    else if (!visible) audio.pause();
  }
  k.tl.eventCallback('onUpdate', sincronizar);
  ScrollTrigger.create({
    trigger: k.root, start: 'top top', end: 'bottom bottom',
    onToggle: sincronizar,
  });
  document.addEventListener('visibilitychange', sincronizar);
}

function transiciones(k, paginas, intervalo, duracion) {
  paginas.slice(1).forEach((pagina, i) => {
    const tiempo = typeof intervalo === 'number' ? intervalo * (i + 1) : intervalo[i + 1];
    k.entra(`pagina-${pagina}`, tiempo, {}, { dur: duracion, ease: 'sine.inOut' });
    k.tl.set(k.$(`pagina-${paginas[i]}`), { autoAlpha: 0 }, tiempo + duracion);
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
    : Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i);
  return {
    id,
    nombre,
    pasos: id === 'senal' ? 4.1 + intervalo : Math.max(1, paginas.length * intervalo - 0.4),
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
            <g class="flecha-scroll" fill="none" stroke="${ROJO}" stroke-width="8">
              <line x1="841.9" y1="1085.9" x2="841.9" y2="1124"/>
              <polyline points="852.6,1116.4 841.9,1128 831.2,1116.4"/>
            </g>
          </g>
        </svg>`;
    },
    build(k) {
      transiciones(k, paginas, intervalo, fundido);
      if (id === 'portada') {
        k.sale('flecha-portada', 1.10, {}, { dur: 0.36, ease: 'sine.inOut' });
        const [[x, y], [destinoX, destinoY]] = datos.portada;
        k.tl.to(k.$('escobar-portada'), {
          x: destinoX - x, y: destinoY - y, duration: 1.05, ease: 'sine.inOut',
        }, 1.10);
      }
      paginas.forEach((pagina, i) => {
        const inicio = i * intervalo;
        k.crece(`hito-linea-${pagina}`, inicio + 0.04, 'top', { dur: 0.46 });
        k.entra(`hito-punto-${pagina}`, inicio + 0.24, { scale: 0 }, { dur: 0.22 });
        k.barre(k.$('titulo-v03').filter(el => el.closest('.cuadro-v03').dataset.g === `pagina-${pagina}`),
          inicio + 0.06, 'izq', { dur: 0.46, stagger: 0.07 });
        k.entra(k.$('hito-v03').filter(el => el.closest('.cuadro-v03').dataset.g === `pagina-${pagina}`),
          inicio + 0.24, { x: -18 }, { dur: 0.34 });
      });
      if (id === 'consecuencias') k.entra('sector-v03', 0.08, {}, { dur: 0.25, stagger: 0.065 });
      if (id === 'catedral') {
        for (const [pagina, inicio, origen] of [[19, 1.24, '66% 69%'], [21, 4.34, '52% 26%']]) {
          const imagen = k.$(`pagina-${pagina}`)[0].querySelector(':scope > img');
          k.tl.to(imagen, { scale: 1.65, transformOrigin: origen, duration: 0.8, ease: 'sine.inOut' }, inicio);
        }
      }
      if (id === 'tequendama') {
        k.tl.to(k.$('hotel-fachada'), { scale: 1.14, x: -26, y: -20, duration: 0.77, ease: 'sine.inOut' }, 2.88);
        k.tl.fromTo(k.$('hotel-interior'), { scale: 0.9, x: 42, y: 18 }, {
          scale: 1, x: 0, y: 0, duration: 0.70, ease: 'sine.inOut',
        }, 2 * intervalo);
      }
      for (const [pagina, cantidad] of [[23, 5], [29, 4]]) {
        const indice = paginas.indexOf(pagina);
        if (indice < 0) continue;
        for (let i = 0; i < cantidad; i++) {
          k.entra(`grupo-${pagina}-${i}`, indice * intervalo + 0.35 + i * 0.15, {}, { dur: 0.24 });
        }
      }
      if (id === 'ubicacion') k.entra('punto-ubicacion-v03', intervalo + 0.28, { scale: 0 }, { dur: 0.26, stagger: 0.045 });
      if (id === 'operativo') {
        for (let i = 1; i <= 3; i++) {
          k.entra(`version-${i}`, intervalo + 0.25 + (i - 1) * 0.34, { y: 14 }, { dur: 0.30 });
          k.barre(`barra-${i}`, 2 * intervalo + i * 0.13, 'izq', { dur: 0.48, ease: 'sine.out' });
        }
      }
      if (id === 'senal') {
        armarAudio(k, intervalo);
        k.entra('plano-exacto-v03', intervalo + 0.15, { y: 22 }, { dur: 0.32 });
        k.origen('resto exacto onda');
        k.sale('resto', intervalo + 0.52, { scale: 0 }, { dur: 0.18, stagger: 0.035 });
        k.tl.to(k.$('exacto'), { keyframes: { scale: [1, 1.65, 1] }, duration: 0.32 }, intervalo + 1.05);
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
