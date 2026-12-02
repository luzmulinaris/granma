import 'lenis/dist/lenis.css';
import './styles/main.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import Lenis from 'lenis';

import { NUCLEOS_V03 as NUCLEOS, htmlSecuenciaV03, animaSecuenciaV03 } from './lib/diseno-v03.js';
import { crearKit } from './lib/anim.js';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

// Página de diseño (pt) → se escala entera para entrar en la ventana.
const ANCHO = 1684;
const ALTO = 1190;
const raiz = document.documentElement;

function escalar() {
  const vw = raiz.clientWidth;
  const vh = window.innerHeight;
  const s = Math.min(vw / ANCHO, vh / ALTO);
  raiz.style.setProperty('--s', s.toFixed(5));
  const altoCabecera = 140 * s;
  const altoRelato = Math.max(1, vh - altoCabecera);
  const anchoMaqueta = 1920;
  const altoMaqueta = 1080;
  const escalaV03 = Math.min(vw / anchoMaqueta, altoRelato / altoMaqueta);
  const margenV03 = (altoRelato - altoMaqueta * escalaV03) / 2;
  raiz.style.setProperty('--escala-v03', String(escalaV03));
  raiz.style.setProperty('--fondo-ancho-relato', `${vw / escalaV03}px`);
  raiz.style.setProperty('--fondo-alto-relato', `${altoRelato / escalaV03}px`);
  raiz.style.setProperty('--top-v03', `${altoCabecera + margenV03}px`);
  raiz.style.setProperty('--oy', `${Math.max(0, (vh - ALTO * s) / 2).toFixed(1)}px`);
}
escalar();
window.addEventListener('resize', escalar);

// ?ver=3:4.5 salta al núcleo 3, paso 4.5 (sirve para revisar un momento puntual)
const ver = new URLSearchParams(location.search).get('ver');
const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------ secciones
const historia = document.getElementById('historia');
const secciones = NUCLEOS.map((n) => {
  const sec = document.createElement('section');
  sec.className = 'nucleo nucleo-v03';
  sec.id = n.id;
  sec.setAttribute('aria-label', n.nombre);
  if (n.altoContinuo) {
    sec.classList.add('nucleo-v03--continuo');
    sec.style.setProperty('--alto-continuo', `${n.altoContinuo}px`);
  } else {
    sec.style.setProperty('--pasos', n.pasos);
  }
  sec.style.setProperty('--fondo-nucleo', n.fondo);
  sec.innerHTML = `<div class="pin"><div class="stage stage-v03">${n.html()}</div></div>`;
  historia.append(sec);
  return sec;
});

const paneles = secciones.map(seccion => seccion.querySelector('.pin'));
const imagenesApertura = paneles.map((panel, i) => {
  if (i === 0 || panel.closest('.nucleo-v03--continuo') || panel.querySelector('.portada-compartida-v03')) {
    return null;
  }
  return panel.querySelector('.cuadro-v03:first-child > img');
});
let imagenEntrante;
let panelSaliente;

function actualizarLienzo() {
  const y = window.scrollY;
  const siguiente = secciones.findIndex(seccion => seccion.offsetTop > y);
  const activo = siguiente < 0 ? secciones.length - 1 : Math.max(0, siguiente - 1);
  const fondoActual = secciones[activo].style.getPropertyValue('--fondo-nucleo');
  const altoLienzo = Math.min(window.innerHeight, paneles[activo].offsetHeight);
  const distancia = siguiente < 0 ? Infinity : secciones[siguiente].offsetTop - y;
  const avance = Math.max(0, 1 - distancia / altoLienzo);
  const progreso = avance * avance * (3 - 2 * avance);

  historia.style.backgroundColor = progreso > 0
    ? gsap.utils.interpolate(fondoActual, NUCLEOS[siguiente].fondo, progreso)
    : fondoActual;

  const panel = paneles[activo];
  if (panelSaliente !== panel) {
    panelSaliente?.style.removeProperty('--recorte-linea');
    panelSaliente = panel;
  }
  const salidaLinea = Math.min(1, avance * 5);
  const recorteLinea = reducido ? Number(avance > 0) : 1 - (1 - salidaLinea) ** 3;
  panel.style.setProperty('--recorte-linea', `${recorteLinea * 100}%`);

  const imagen = !reducido && progreso > 0 ? imagenesApertura[siguiente] : null;
  if (imagenEntrante !== imagen) {
    imagenEntrante?.style.removeProperty('translate');
    imagenEntrante = imagen;
  }
  imagenEntrante?.style.setProperty('translate', `0 ${28 * (1 - progreso)}px`);
}

window.addEventListener('scroll', actualizarLienzo, { passive: true });
window.addEventListener('resize', actualizarLienzo);
actualizarLienzo();

// ---------------------------------------------------------- scroll suave
let lenis = null;
if (!ver && !reducido) {
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, touchMultiplier: 1.2 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Reconstrucciones optativas, independientes de la línea de tiempo del relato.
const visor = document.createElement('dialog');
visor.className = 'visor-reconstruccion';
visor.setAttribute('aria-label', 'Reconstrucción ilustrada');
visor.innerHTML = `<div class="stage stage-v03"></div>
  <div class="visor-reconstruccion__scroll" tabindex="0" autofocus aria-label="Desplazá para avanzar en la reconstrucción" data-lenis-prevent>
    <div class="visor-reconstruccion__recorrido" aria-hidden="true"></div>
  </div>
  <div class="visor-reconstruccion__controles">
    <form method="dialog"><button type="submit" aria-label="Cerrar reconstrucción">×</button></form>
  </div>`;
document.body.append(visor);
const escenaVisor = visor.querySelector('.stage');
const scrollVisor = visor.querySelector('.visor-reconstruccion__scroll');
function encuadrarReconstruccion() {
  if (!visor.open) return;
  const { clientWidth: ancho, clientHeight: alto } = visor;
  const anchoMaqueta = 1920;
  const altoMaqueta = 1080;
  const escalaCompleta = Math.max(ancho / anchoMaqueta, alto / altoMaqueta);
  // Respeta las cajas de texto cercanas a los bordes de la maqueta.
  const escala = Math.min(escalaCompleta, ancho / 1872, alto / 944);
  visor.style.setProperty('--escala-visor-v03', String(escala));
  visor.style.setProperty('--top-visor-v03', `${(alto - altoMaqueta * escala) / 2}px`);
  visor.style.setProperty('--fondo-ancho-visor', `${ancho / escala}px`);
  visor.style.setProperty('--fondo-alto-visor', `${alto / escala}px`);
  visor.classList.toggle('visor-reconstruccion--extendido', escala < escalaCompleta);
}
new ResizeObserver(encuadrarReconstruccion).observe(visor);

let animacionVisor;
let cierreVisor;
let fundidoVisor;

function cerrarReconstruccion() {
  if (!visor.open || fundidoVisor) return;
  if (reducido) {
    visor.close();
    return;
  }
  fundidoVisor = gsap.to(visor, {
    opacity: 0, duration: 0.42, ease: 'sine.inOut',
    onComplete: () => visor.close(),
  });
}

function actualizarReconstruccion() {
  if (!animacionVisor || !visor.open || fundidoVisor) return;
  const recorrido = scrollVisor.scrollHeight - scrollVisor.clientHeight;
  const progreso = recorrido > 0 ? scrollVisor.scrollTop / recorrido : 0;
  const progresoEscena = Math.min(1, progreso / 0.86);
  animacionVisor.progress(progresoEscena);

  clearTimeout(cierreVisor);
  if (recorrido > 0 && scrollVisor.scrollTop >= recorrido - 1) {
    cierreVisor = setTimeout(cerrarReconstruccion, 450);
  }
}

scrollVisor.addEventListener('scroll', actualizarReconstruccion, { passive: true });

historia.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-reconstruccion]');
  if (!boton || visor.open) return;
  const nombre = boton.dataset.reconstruccion;
  escenaVisor.innerHTML = htmlSecuenciaV03(nombre);
  animacionVisor = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
  animaSecuenciaV03(crearKit(animacionVisor, escenaVisor), nombre);
  lenis?.stop();
  visor.showModal();
  encuadrarReconstruccion();
  scrollVisor.scrollTop = 0;
  actualizarReconstruccion();
});
visor.querySelector('form').addEventListener('submit', (e) => {
  e.preventDefault();
  cerrarReconstruccion();
});
visor.addEventListener('close', () => {
  clearTimeout(cierreVisor);
  fundidoVisor?.kill();
  fundidoVisor = null;
  visor.style.removeProperty('opacity');
  animacionVisor?.kill();
  animacionVisor = null;
  escenaVisor.replaceChildren();
  lenis?.start();
});

// ------------------------------------------------------------ animaciones
function animar() {
  try {
    armar();
  } finally {
    raiz.classList.add('listo');
  }
}

function armar() {
  NUCLEOS.forEach((n, i) => {
    const sec = secciones[i];
    if (n.altoContinuo) return;
    // Línea de tiempo atada al scroll: 1 unidad = 1 paso.
    const tl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      onUpdate: actualizarLienzo,
      scrollTrigger: { trigger: sec, start: 'top top', end: () => `+=${sec.offsetHeight - paneles[i].offsetHeight}`, scrub: ver ? true : 0.35 },
    });
    const k = crearKit(tl, sec);
    n.build(k);
    if (tl.duration() > n.pasos) console.warn(`[${n.id}] la animación dura ${tl.duration().toFixed(2)} y pasos = ${n.pasos}`);
    tl.set({}, {}, n.pasos);

    // Entrada del núcleo (título en paneo horizontal + bajada).
    if (k.intro) {
      if (ver) k.intro.progress(1);
      else if (i === 0) k.intro.delay(0.25).play();
      else {
        const st = ScrollTrigger.create({
          trigger: sec,
          start: 'top 55%',
          onEnter: () => k.intro.play(),
          onLeaveBack: () => k.intro.reverse(),
        });
        if (st.progress > 0) k.intro.progress(1);
      }
    }
  });
  ScrollTrigger.refresh();

  if (ver) {
    const [i, t = 0] = ver.split(':').map(Number);
    const sec = secciones[i];
    if (!sec) return;
    if (NUCLEOS[i].altoContinuo) {
      window.scrollTo(0, sec.offsetTop + t * window.innerHeight);
      actualizarLienzo();
      return;
    }
    const tramo = sec.offsetHeight - paneles[i].offsetHeight;
    window.scrollTo(0, sec.offsetTop + (t / NUCLEOS[i].pasos) * tramo);
    ScrollTrigger.update();
    actualizarLienzo();
  }
}

// Las tipografías cambian el ancho de los textos: se espera a que carguen.
const fuentes = document.fonts?.ready ?? Promise.resolve();
Promise.race([fuentes, new Promise((r) => setTimeout(r, 2500))]).then(animar);

// ------------------------------------------------------------------ índice
const boton = document.querySelector('.menu-btn');
const indice = document.getElementById('indice');
const lista = indice.querySelector('.indice__lista');
lista.innerHTML = NUCLEOS
  .filter((n) => n.enIndice !== false)
  .map((n) => `<li><a href="#${n.id}">${n.nombre}</a></li>`)
  .join('');
indice.hidden = false;
indice.inert = true;

function alternar(abrir = !indice.classList.contains('abierto')) {
  indice.classList.toggle('abierto', abrir);
  indice.inert = !abrir;
  boton.setAttribute('aria-expanded', String(abrir));
  boton.setAttribute('aria-label', abrir ? 'Cerrar índice' : 'Abrir índice');
  if (lenis) abrir ? lenis.stop() : lenis.start();
}
boton.addEventListener('click', () => alternar());
window.addEventListener('keydown', (e) => e.key === 'Escape' && alternar(false));
lista.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  const sec = document.getElementById(a.hash.slice(1));
  // el salto ocurre tapado por el índice; al cerrarse ya se ve el núcleo
  const y = sec.offsetTop + 2;
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
  history.replaceState(null, '', a.hash);
  alternar(false);
});
