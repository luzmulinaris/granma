import explosionUrl from '../assets/explosion.svg';
import { pieza, url } from './ui.js';

const intervalos = {
  lara: [0, 1.0, 2.35, 3.55],
  cano: [0, 0.85, 1.65, 3.0, 4.35, 5.65],
  galan: [0, 1.50, 2.65],
  espectador: [0, 2.1],
  avianca: [0, 1.45],
  das: [0, 1.4],
};

const figurasGalan = [
  [793, 349], [865, 385], [908, 412], [820, 404], [952, 362],
];

const moto = (x, y, ancho, orientacion, grupo) => `<div class="pieza-v03" data-g="${grupo}" style="left:${x}px;top:${y}px;width:${ancho}px;height:${ancho * 0.44}px">
  <img src="${url('svg/moto-recorrido.svg')}" class="${orientacion}" data-g="${grupo}-normal" alt="">
  <img src="${url('svg/moto-disparo.svg')}" class="${orientacion}" data-g="${grupo}-disparo" alt="">
</div>`;

const destello = (grupo, x, y, ancho, bomba = false) => `<span data-g="${grupo}"
  class="${bomba ? 'bomba-v03' : 'escena-impacto'}" aria-hidden="true"
  style="left:${x}px;top:${y}px;width:${ancho}px;height:${ancho}px;${bomba ? `background-image:url(${explosionUrl})` : ''}"></span>`;

export const fotogramasV03 = (nombre) => intervalos[nombre];

export function capasSecuenciaV03(nombre) {
  switch (nombre) {
    case 'lara':
      return moto(1330, 430, 125, 'hacia-izquierda', 'moto-lara')
        + destello('impacto-lara', 1152, 394, 87);
    case 'cano':
      return pieza('lara-auto', [983, 625, 214, 94], 'auto-cano', 'vehiculo-svg')
        + pieza('cano-auto-chocado', [1788, 661, 137, 122], 'auto-chocado-v03', 'vehiculo-svg')
        + moto(625, 897, 125, '', 'moto-cano')
        + destello('impacto-cano', 1045, 777, 86);
    case 'galan':
      return `<div class="mano-v03" data-g="mano-galan-v03">
        ${pieza('galan-saludo', [-117, 0, 151, 354], null, 'vehiculo-svg')}
      </div>` + figurasGalan.map(([x, y], i) => destello(`impacto-galan-${i}`, x, y, 120)).join('');
    case 'espectador':
      return pieza('espectador-camion-v03', [732, 565, 326, 161], 'camion-v03', 'vehiculo-svg')
        + `<img class="abs grafico-v03" data-g="detalle-espectador" src="${url('img/v03/detalle-espectador.svg')}" alt=""
          style="left:958px;top:435px;width:332px;height:226px;visibility:hidden">`
        + destello('impacto-espectador', 841, 409, 318, true);
    case 'avianca':
      return `<img class="abs avianca-v03" data-g="avion-v03" src="${url('img/movimiento-v02-36.webp')}"
        alt="" style="left:259px;top:644px;width:475px;height:321px">`
        + destello('impacto-avianca', 818, 394, 280, true);
    case 'das':
      return pieza('das-auto', [911, 659, 225, 141], 'auto-das-v03', 'vehiculo-svg')
        + destello('impacto-das', 900, 587, 239, true)
        + [[1110, 656, 322, 58], [572, 684, 323, 59]].map(([x, y, ancho, alto], i) =>
          `<img class="abs grafico-v03" data-g="das-cartel-${i + 1}"
            src="${url(`img/v03/das-cartel-${i + 1}.webp`)}" alt=""
            style="left:${x}px;top:${y}px;width:${ancho}px;height:${alto}px">`).join('');
  }
}

function impacto(k, grupo, tiempo) {
  k.entra(grupo, tiempo, { scale: 0.55 }, { dur: 0.09 });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const [destello] = k.$(grupo);
  k.tl.to(destello, {
    keyframes: [-4, 4, -2, 0].map(x => ({ x, duration: 0.045 })),
  }, tiempo + 0.09);
  k.tl.to(k.$('secuencia-v03'), {
    keyframes: [[-8, 4], [6, -3], [-3, 2], [0, 0]].map(([x, y]) => ({ x, y, duration: 0.03, ease: 'none' })),
  }, tiempo + 0.09);
}

function cambiarMoto(k, grupo, tiempo) {
  k.entra(`${grupo}-disparo`, tiempo, {}, { dur: 0.08 });
  k.sale(`${grupo}-normal`, tiempo, {}, { dur: 0.08 });
}

export function animaCapasV03(k, nombre) {
  const { tl, $ } = k;
  switch (nombre) {
    case 'lara':
      tl.to($('moto-lara'), { keyframes: [
        { x: -95, y: -112, duration: 0.43, ease: 'sine.inOut' },
        { x: -309, y: -112, duration: 0.65, ease: 'sine.inOut' },
      ] }, 1.14);
      cambiarMoto(k, 'moto-lara', 2.53);
      impacto(k, 'impacto-lara', 2.67);
      k.sale('impacto-lara moto-lara-disparo', 3.78, {}, { dur: 0.18 });
      tl.to($('moto-lara-normal'), { autoAlpha: 1, duration: 0.12 }, 3.78);
      tl.to($('moto-lara'), { keyframes: [
        { x: -435, y: -112, duration: 0.26, ease: 'sine.in' },
        { x: -920, y: -41, duration: 0.65, ease: 'sine.out' },
      ] }, 3.86);
      return 5.2;
    case 'cano': {
      const auto = $('auto-cano');
      tl.set(auto, { rotation: 180 }, 1.70);
      k.entra('auto-cano', 1.70, { x: 115 }, { dur: 0.4 });
      tl.to(auto, { x: -112, duration: 0.23, ease: 'sine.in' }, 2.11);
      tl.to(auto, { keyframes: [30, 60, 90, 120, 150, 180].map(grados => {
        const rad = grados * Math.PI / 180;
        return { x: -112 - 88 * Math.sin(rad), y: 88 * (1 - Math.cos(rad)),
          rotation: 180 - grados, duration: 0.081, ease: 'none' };
      }) }, 2.34);
      tl.to(auto, { x: -55, duration: 0.36, ease: 'sine.out' }, 2.826);
      k.entra('moto-cano', 3.25, {}, { dur: 0.24 });
      tl.to($('moto-cano'), { x: 320, duration: 0.68, ease: 'sine.inOut' }, 3.48);
      tl.to(auto, { y: 155, duration: 0.53, ease: 'sine.inOut' }, 3.53);
      cambiarMoto(k, 'moto-cano', 4.50);
      impacto(k, 'impacto-cano', 4.62);
      k.sale('impacto-cano moto-cano', 5.57, {}, { dur: 0.23 });
      tl.to(auto, { x: 755, y: 45, rotation: -14, duration: 0.65, ease: 'sine.in' }, 5.66);
      k.sale('auto-cano', 6.31, {}, { dur: 0.08 });
      k.entra('auto-chocado-v03', 6.31, {}, { dur: 0.09 });
      return 6.88;
    }
    case 'galan':
      tl.to($('mano-galan-v03'), {
        keyframes: [12, -11, 12, -11, 0].map(rotation => ({ rotation, duration: 0.18, ease: 'sine.inOut' })),
      }, 0.20);
      k.sale('mano-galan-v03', 1.50, {}, { dur: 0.28 });
      figurasGalan.forEach((_, i) => impacto(k, `impacto-galan-${i}`, 2.96 + i * 0.16));
      return 4.23;
    case 'espectador': {
      const entradaCamion = 0.05;
      const duracionEntrada = 1.25;
      k.entra('camion-v03', entradaCamion, { x: 1200 }, { dur: duracionEntrada, ease: 'sine.out' });
      k.entra('detalle-espectador', entradaCamion + duracionEntrada + 0.12, {}, { dur: 0.32 });
      k.sale('detalle-espectador', 2.10, {}, { dur: 0.28 });
      impacto(k, 'impacto-espectador', 2.40);
      return 3.30;
    }
    case 'avianca':
      tl.to($('avion-v03'), { keyframes: [
        { x: 155, y: -120, rotation: -7, duration: 0.59, ease: 'sine.in' },
        { x: 370, y: -275, rotation: 17, duration: 0.89, ease: 'sine.out' },
      ] }, 0.27);
      impacto(k, 'impacto-avianca', 1.90);
      k.sale('impacto-avianca', 2.26, {}, { dur: 0.23 });
      tl.to($('avion-v03'), { x: 770, y: 20, rotation: 43, duration: 1.0, ease: 'sine.inOut' }, 2.38);
      return 3.68;
    case 'das':
      k.entra('auto-das-v03', 0.18, { x: 1040 }, { dur: 0.68, ease: 'sine.out' });
      k.entra('das-cartel-1', 0.18, {}, { dur: 0.23 });
      k.entra('das-cartel-2', 2.20, {}, { dur: 0.23 });
      impacto(k, 'impacto-das', 2.20);
      return 3.03;
  }
}
