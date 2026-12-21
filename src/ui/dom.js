export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
export const movimientoReducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Muestra un elemento (la animación de entrada la define el CSS). */
export function mostrar(el) {
  if (!el) return;
  el.classList.remove('saliendo');
  el.hidden = false;
}

/** Oculta un elemento con animación de salida (clase .saliendo en el CSS). */
export function ocultar(el) {
  if (!el || el.hidden) return Promise.resolve();
  if (movimientoReducido()) {
    el.hidden = true;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    el.classList.add('saliendo');
    let hecho = false;
    const fin = (e) => {
      if (hecho || (e && e.target !== el)) return;
      hecho = true;
      el.removeEventListener('animationend', fin);
      if (el.classList.contains('saliendo')) {
        el.hidden = true;
        el.classList.remove('saliendo');
      }
      resolve();
    };
    el.addEventListener('animationend', fin);
    setTimeout(fin, 450);
  });
}

const ICONOS = {
  microfono: '<path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  detener: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  sonido: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  silencio: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6M21 9l-5 6"/>',
  casa: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>',
  izquierda: '<path d="m15 5-7 7 7 7"/>',
  derecha: '<path d="m9 5 7 7-7 7"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
  enviar: '<path d="M4 12 20 4l-6 16-3-7-7-1Z"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  mensaje: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
  play: '<path d="M8 5v14l11-7L8 5Z"/>',
  girar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
};

export function icono(nombre, clase = 'icono') {
  return `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre] ?? ''}</svg>`;
}

/** Rellena los <i data-icono="..."> del HTML con su SVG. */
export function pintarIconos(raiz = document) {
  for (const el of $$('[data-icono]', raiz)) el.outerHTML = icono(el.dataset.icono);
}
