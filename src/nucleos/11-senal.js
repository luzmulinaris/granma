// NÚCLEO 11 · La última señal — p. 49 a 51 del PDF
import geo from '../data/geo.json';
import { linea, punto, titulo, texto, svg, llamadas, url } from '../lib/ui.js';
import { plano } from '../lib/plano.js';
import { PIEZAS } from '../data/piezas-radio.js';

const CITA = "\"A la 1:35 cometió el error que todos estábamos esperando. Su conversación telefónica duró cerca de cuatro minutos y por primera vez en los 7 meses de persecución violó su seguridad personal, ese tiempo nos permitió ubicar con exactitud el sitio donde se encontraba\"";


const R = geo.fotos.radio.p51;
const DESPLAZAMIENTO_RADIO_X = 28;
const radio = llamadas(geo.llamadas.radio.map((llamada) => ({
  ...llamada,
  box: [llamada.box[0] + DESPLAZAMIENTO_RADIO_X, ...llamada.box.slice(1)],
  dot: [llamada.dot[0] + DESPLAZAMIENTO_RADIO_X, llamada.dot[1]],
  line: llamada.line.map(([x, y]) => [x + DESPLAZAMIENTO_RADIO_X, y]),
})), 'c');
const indiceLlamada = (nombre) => geo.llamadas.radio.findIndex((c) => c.text === nombre);

export default {
  id: 'senal',
  nombre: 'La última señal',
  pasos: 10.2,

  html: () => `
    <!-- p.49 -->
    <div class="cabeza" data-g="cabeza">
      ${texto('tema-editorial', "La última señal", 104, 185, null, 'tema')}
      ${titulo("Ubicación exacta", 104, 242, 'titulo--editorial')}
      ${texto('bajada texto-editorial', "Tal como lo esperaban, Escobar se comunicó nuevamente con su familia el 2 de diciembre, manteniendo una llamada de más de dos minutos, facilitando la localización de su ubicación.", 111, 321, 595, 'bajada')}
    </div>
    <blockquote class="abs cita-editorial" data-g="cita" style="left:125px;top:426px;width:565px">${CITA}</blockquote>

    ${linea(851, 140, 415, 'tramo-fecha')}
    ${punto(851, 415, 'punto-fecha')}
    ${texto('fecha', '2 de diciembre de 1993', 885, 380, null, 'fecha-exacta')}
    ${texto('sub', 'Ubicación exacta', 883, 442, null, 'exacta')}
    <div class="plano-editorial" data-g="plano">${plano()}</div>

    <!-- p.51 -->
    ${texto('titulo titulo--rojo titulo--40', '<span>La clave: el equipo de radiolocalización</span>', 104, 310, null, 'clave')}
    <div class="despiece" data-g="despiece" role="img" aria-label="Receptor radiogoniométrico en vista explotada" style="left:${R[0] + DESPLAZAMIENTO_RADIO_X}px;top:${R[1]}px;width:${R[2]}px;height:${R[3]}px">
      ${PIEZAS.map(
        ([, pol], i) =>
          `<i data-g="pz${i}" style="background-image:url(${url('img/radio.webp')});clip-path:polygon(${pol.map((p) => `${p[0]}% ${p[1]}%`).join(',')})"></i>`,
      ).join('')}
    </div>
    ${svg(radio.lineas)}
    ${radio.cajas}
  `,

  build(k) {
    const { tl, $ } = k;

    // p.49 · título + bajada; aparece el texto rojo entre comillas
    k.cabeza();
    k.entra('cita', 0.35, { x: -50, clipPath: 'inset(0% 100% 0% 0%)' }, { dur: 0.3, stagger: 0.14, ease: 'power3.out' });

    // p.50 · ubicación exacta: de los 12 puntos queda uno solo
    k.sale('cita bajada', 4.6, { y: -30 }, { dur: 0.25 });
    k.crece('tramo-fecha', 2, 'top', { dur: 0.3 });
    k.entra('punto-fecha', 2.20, { scale: 0 }, { dur: 0.2 });
    k.entra('fecha-exacta exacta', 2.0, { x: -60, clipPath: 'inset(0% 100% 0% 0%)' }, { dur: 0.35, ease: 'power3.out' });
    k.entra('plano', 2.05, { y: 40 }, { dur: 0.35 });
    k.origen('resto exacto onda');
    tl.to($('resto'), { scale: 0, duration: 0.18, stagger: 0.06, ease: 'back.in(2)' }, 2.75);
    tl.to($('exacto'), { keyframes: { scale: [1, 1.9, 1] }, duration: 0.3, ease: 'power1.inOut' }, 3.45);
    tl.fromTo(
      $('onda'),
      { autoAlpha: 0, scale: 1 },
      { keyframes: { autoAlpha: [0, 0.9, 0], scale: [1, 5, 9] }, duration: 0.6, stagger: 0.22, ease: 'none', immediateRender: true },
      3.5,
    );

    // p.51 · el despiece de la radio se va formando, pieza por pieza
    k.sale('fecha-exacta exacta plano tramo-fecha punto-fecha', 4.6, { y: -30 }, { dur: 0.25 });
    k.entra('clave', 4.8, { x: -60, clipPath: 'inset(0% 100% 0% 0%)' }, { dur: 0.35, ease: 'power3.out' });
    PIEZAS.forEach(([nombre], i) => {
      const t = 5.3 + i * 0.3;
      k.entra(`pz${i}`, t, { y: -70, x: i % 2 ? 40 : -40, scale: 1.12 }, { dur: 0.3, ease: 'power3.out' });
      const c = indiceLlamada(nombre);
      if (c >= 0) k.llamada(`c${c}`, t + 0.16);
    });
  },
};
