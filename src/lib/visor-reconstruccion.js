import gsap from 'gsap';
import { htmlSecuenciaV03, animaSecuenciaV03 } from './diseno-v03.js';
import { crearKit } from './anim.js';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(DrawSVGPlugin, SplitText);

export function prepararReconstrucciones(historia, reducido) {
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
  new ResizeObserver(() => requestAnimationFrame(encuadrarReconstruccion)).observe(visor);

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
  });
}
