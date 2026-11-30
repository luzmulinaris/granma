import datos from '../data/v03.json';
import { ROJO, url } from './ui.js';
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

function cuadro(tipo, pagina, contenido = '') {
  const prefijo = tipo === 'relato' ? 'relato' : 'secuencia';
  return `<div class="cuadro-v03" data-g="pagina-${pagina}">
    <img src="${url(`img/v03/${prefijo}-${pagina}.webp`)}" alt=""
      width="1920" height="1080" ${pagina !== 1 && tipo === 'relato' ? 'loading="lazy"' : ''} decoding="async">
    <p class="v03-lectura">${escapar(datos[tipo][pagina])}</p>
    ${contenido}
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
    : `<path d="M932.33 705.90 1032.25 573.86H1222.94"/>
       <rect x="1208.40" y="559.32" width="29.08" height="29.08"/>`;
  return `<img class="abs hotel-v03" data-g="hotel-${parte}" src="${url(`img/v03/hotel-${parte}.webp`)}" alt=""
    style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
    <svg class="hotel-conexiones-v03" aria-hidden="true" viewBox="0 0 1920 1080">${conexiones}</svg>`;
}

function capasRelato(pagina) {
  if (pagina === 31 || pagina === 32) return capaHotel(pagina);
  const graficos = (datos.graficos[pagina] ?? []).map(([nombre, [x, y, x2, y2]]) =>
    `<img class="abs grafico-v03" data-g="${nombre}" src="${url(`img/v03/${nombre}.webp`)}" alt=""
      style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">`).join('');
  const puntos = pagina === 34 ? datos.puntos.map(([x, y]) =>
    `<span class="punto-v03" data-g="punto-ubicacion-v03" aria-hidden="true" style="left:${x}px;top:${y}px"></span>`).join('') : '';
  const fecha = datos.fechas[pagina];
  const rotulo = fecha ? `<span class="v03-fecha" aria-hidden="true" style="left:${fecha[1]}px;top:${fecha[2]}px">${escapar(fecha[0])}</span>` : '';
  if (pagina !== 36) return graficos + puntos + rotulo;
  const [x, y, x2, y2] = datos.radio;
  return `<div class="abs radio-v03" style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
    ${PIEZAS.map(([nombre, poligono]) => `<span data-g="radio-pieza-v03" role="img" aria-label="${nombre}"
      style="background-image:url(${url('img/v03/radio.webp')});clip-path:polygon(${poligono.map(([px, py]) => `${px}% ${py}%`).join(',')})"></span>`).join('')}
    <img src="${url('img/v03/radio.webp')}" data-g="radio-completa-v03" alt="">
  </div>`;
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
  boton.addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    estado.textContent = '';
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== 'AbortError') estado.textContent = 'No se pudo reproducir el audio.';
    }
  });
  k.tl.eventCallback('onUpdate', () => {
    if (!audio.paused && k.tl.time() >= fin) audio.pause();
  });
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
  const paginas = Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i);
  return {
    id,
    nombre,
    pasos: id === 'senal' ? 4.1 : Math.max(1, paginas.length * intervalo - 0.4),
    html() {
      const cuadros = paginas.map(pagina => cuadro('relato', pagina,
        botonCrimen(pagina) + capasRelato(pagina) + (pagina === 35 ? controlAudio() : ''))).join('');
      if (id !== 'portada') return cuadros;
      const [x, y, x2, y2] = datos.portada[0];
      return `<h1 class="v03-lectura">La caída de Pablo Escobar</h1>${cuadros}
        <img class="escobar-portada-v03" data-g="escobar-portada" src="${url('img/v03/escobar-portada.webp')}"
          width="${x2 - x}" height="${y2 - y}" alt="Pablo Escobar"
          style="left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px">
        <svg class="abs capa" viewBox="0 0 1920 1080" width="1920" height="1080" aria-hidden="true">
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
      if (id === 'consecuencias') k.entra('consecuencias', 0.12, { scale: 0.9 }, { dur: 0.48, ease: 'sine.out' });
      if (id === 'tequendama') {
        k.tl.to(k.$('hotel-fachada'), { scale: 1.14, x: -26, y: -20, duration: 0.77, ease: 'sine.inOut' }, 2.88);
        k.tl.fromTo(k.$('hotel-interior'), { scale: 0.9, x: 42, y: 18 }, {
          scale: 1, x: 0, y: 0, duration: 0.70, ease: 'sine.inOut',
        }, 2 * intervalo);
      }
      if (id === 'ubicacion') k.entra('punto-ubicacion-v03', intervalo + 0.28, { scale: 0 }, { dur: 0.26, stagger: 0.045 });
      if (id === 'operativo') {
        for (let i = 1; i <= 3; i++) {
          k.entra(`version-${i}`, intervalo + 0.25 + (i - 1) * 0.34, { y: 14 }, { dur: 0.30 });
          k.barre(`barra-${i}`, 2 * intervalo + i * 0.13, 'izq', { dur: 0.48, ease: 'sine.out' });
        }
      }
      if (id === 'senal') {
        armarAudio(k, intervalo + fundido);
        k.entra('radio-pieza-v03', 1.75, { y: -32 }, { dur: 0.3, stagger: 0.105 });
        k.entra('radio-completa-v03', 3.56, {}, { dur: 0.18 });
        k.sale('radio-pieza-v03', 3.74, {}, { dur: 0.1 });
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
