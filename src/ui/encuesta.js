import { PREGUNTAS, PROYECTOS, SITE } from '../config.js';
import { $, esperar, icono, mostrar, ocultar } from './dom.js';
import * as voz from './voz.js';
import { capitalizar, clasificarSiNo } from './interpretar.js';
import { enviarRespuestas, modoDemo } from './envio.js';

// Errores de micrófono con los que no tiene sentido reintentar por voz
const SIN_VOZ = {
  'not-allowed': 'Permite el micrófono para responder con tu voz. Mientras tanto, puedes escribir.',
  'service-not-allowed': 'Este navegador no permite el reconocimiento de voz. Puedes escribir tu respuesta.',
  'audio-capture': 'No encontramos un micrófono. Puedes escribir tu respuesta.',
  'no-soportado': 'Este navegador no reconoce la voz (prueba con Chrome o Safari). Puedes escribir tu respuesta.',
  'requiere-https': 'El micrófono necesita una conexión segura (https). Puedes escribir tu respuesta.',
  network: 'El reconocimiento de voz necesita internet. Puedes escribir tu respuesta.',
};

/**
 * Tres preguntas por voz. Diver las lee en voz alta, se muestran en pantalla
 * y el visitante responde hablando (con respaldo escrito si no hay micrófono).
 *
 * @param {{
 *   alAbrir?: (proyecto) => void,
 *   alCerrar?: () => void,
 *   alEscuchar?: (escuchando: boolean) => void,
 *   alEnviar?: (datos) => void,
 *   alOtroRobot?: (indice: number) => void,
 * }} ganchos
 */
export function iniciarEncuesta(ganchos = {}) {
  const hoja = $('#encuesta');
  const lista = $('#encuesta-preguntas');
  const titulo = $('#encuesta-titulo');
  const elegir = $('#encuesta-elegir');
  const chips = $('#encuesta-robots');
  const control = $('#encuesta-control');
  const mic = $('#encuesta-mic');
  const estado = $('#encuesta-estado');
  const saltar = $('#encuesta-saltar');
  const formTexto = $('#encuesta-texto');
  const campoTexto = formTexto.elements.respuesta;
  const fin = $('#encuesta-fin');
  const finTexto = $('#encuesta-fin-texto');
  const btnOtro = $('#encuesta-otro');
  const btnReintentar = $('#encuesta-reintentar');

  $('#encuesta-demo').hidden = !modoDemo();

  let proyecto = null;
  let respuestas = [];
  let turno = 0;
  let modoTexto = false;
  let enviado = false;
  let accionMic = null; // qué hace el botón grande en cada momento
  let resolverEspera = null; // promesa de "toca el micrófono" o "escribe"

  // ---------- Preguntas en pantalla ----------
  lista.replaceChildren(
    ...PREGUNTAS.map((texto, i) => {
      const li = document.createElement('li');
      li.className = 'pregunta';
      li.dataset.estado = 'pendiente';
      li.innerHTML = `
        <span class="pregunta__num">${i + 1}</span>
        <div class="pregunta__cuerpo">
          <p class="pregunta__texto"></p>
          <p class="pregunta__respuesta"></p>
          <button type="button" class="pregunta__repetir">${icono('microfono')}Responder de nuevo</button>
        </div>`;
      li.querySelector('.pregunta__texto').textContent = texto;
      li.querySelector('.pregunta__repetir').addEventListener('click', () => repetir(i));
      return li;
    }),
  );
  const items = [...lista.children];

  function pintarPregunta(i, est, respuesta) {
    const li = items[i];
    li.dataset.estado = est;
    const r = li.querySelector('.pregunta__respuesta');
    r.classList.toggle('parcial', est === 'activa' && !!respuesta);
    if (respuesta !== undefined) r.textContent = respuesta;
    if (est === 'activa') li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ---------- Botón grande del micrófono ----------
  function ponerEstado(nombre, texto) {
    mic.dataset.estado = nombre;
    estado.textContent = texto;
    const etiquetas = {
      hablando: ['sonido', 'Saltar lo que dice Diver'],
      escuchando: ['detener', 'Terminar mi respuesta'],
      esperando: ['microfono', 'Responder con mi voz'],
      enviando: ['sonido', 'Enviando'],
    };
    const [ic, etiqueta] = etiquetas[nombre] || ['microfono', 'Micrófono'];
    mic.innerHTML = icono(ic);
    mic.setAttribute('aria-label', etiqueta);
    mic.disabled = nombre === 'enviando';
    saltar.hidden = nombre !== 'esperando';
  }

  mic.addEventListener('click', () => accionMic?.());
  saltar.addEventListener('click', () => resolverEspera?.({ saltar: true }));
  formTexto.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = campoTexto.value.trim();
    if (texto.length < 2) return campoTexto.focus();
    campoTexto.value = '';
    resolverEspera?.({ texto });
  });

  // ---------- Diver habla ----------
  async function diverDice(texto, miTurno) {
    if (miTurno !== turno) return;
    ponerEstado('hablando', `${SITE.agente} está hablando… (toca para saltar)`);
    accionMic = () => voz.detener();
    await voz.hablar(texto);
  }

  // ---------- Obtener una respuesta (voz, o texto de respaldo) ----------
  async function obtenerRespuesta(i, automatico) {
    if (modoTexto) {
      ponerEstado('esperando', 'Escribe tu respuesta y toca Enviar');
      control.classList.add('con-texto');
      campoTexto.focus({ preventScroll: true });
      return new Promise((r) => (resolverEspera = r));
    }
    if (!automatico) {
      ponerEstado('esperando', 'Toca el micrófono y responde');
      const r = await new Promise((res) => {
        resolverEspera = res;
        accionMic = () => res({ escuchar: true });
      });
      if (!r.escuchar) return r;
    }
    ponerEstado('escuchando', 'Te escucho… habla ahora');
    accionMic = () => voz.terminarEscucha();
    ganchos.alEscuchar?.(true);
    const r = await voz.escuchar({ largo: true, alParcial: (t) => pintarPregunta(i, 'activa', t) });
    ganchos.alEscuchar?.(false);
    return r;
  }

  function activarModoTexto(mensaje) {
    modoTexto = true;
    formTexto.hidden = false;
    control.classList.add('con-texto');
    estado.textContent = mensaje;
  }

  // ---------- Una pregunta ----------
  async function hacerPregunta(i, miTurno) {
    pintarPregunta(i, 'activa', '');
    let frase = PREGUNTAS[i];
    let fallos = 0;
    for (;;) {
      if (frase) await diverDice(frase, miTurno);
      if (miTurno !== turno) return false;
      const r = await obtenerRespuesta(i, fallos < 2);
      if (miTurno !== turno) return false;

      if (r.texto && r.texto.trim().length >= 2) {
        respuestas[i] = capitalizar(r.texto.trim());
        pintarPregunta(i, 'lista', respuestas[i]);
        return true;
      }
      if (r.saltar) {
        respuestas[i] = '';
        pintarPregunta(i, 'lista', 'Sin respuesta');
        return true;
      }
      if (SIN_VOZ[r.error]) {
        activarModoTexto(SIN_VOZ[r.error]);
        frase = null;
        continue;
      }
      fallos++;
      pintarPregunta(i, 'activa', '');
      frase = fallos < 2 ? 'No te escuché bien. ¿Me repites?' : null;
    }
  }

  // ---------- Flujo completo ----------
  async function correr(desde = 0, presentar = true) {
    const miTurno = ++turno;
    if (presentar) {
      await diverDice(`¡Genial! Te haré tres preguntas sobre ${proyecto.nombre}. Responde con tu voz cuando el micrófono se ponga rojo.`, miTurno);
    }
    for (let i = desde; i < PREGUNTAS.length; i++) {
      if (respuestas[i] !== undefined && i !== desde) continue;
      if (!(await hacerPregunta(i, miTurno))) return;
    }
    if (miTurno === turno) await terminar(miTurno);
  }

  async function terminar(miTurno) {
    ponerEstado('enviando', 'Enviando tus respuestas…');
    accionMic = null;
    const datos = {
      fecha: new Date().toISOString(),
      robot: proyecto.nombre,
      preguntas: PREGUNTAS,
      respuestas: PREGUNTAS.map((_, i) => respuestas[i] || ''),
      compraria: clasificarSiNo(respuestas[2] || ''),
      origen: modoTexto ? 'texto' : 'voz',
    };
    try {
      await enviarRespuestas(datos);
    } catch (err) {
      console.error('[Respuestas]', err);
      if (miTurno !== turno) return;
      ocultarControl();
      fin.hidden = false;
      fin.dataset.estado = 'error';
      finTexto.textContent = 'No pudimos enviar tus respuestas. Revisa tu conexión e inténtalo de nuevo.';
      btnReintentar.hidden = false;
      btnReintentar.onclick = () => {
        fin.hidden = true;
        mostrarControl();
        terminar(turno);
      };
      return;
    }
    if (miTurno !== turno) return;
    enviado = true;
    hoja.classList.add('enviada');
    ocultarControl();
    fin.hidden = false;
    fin.dataset.estado = 'ok';
    btnReintentar.hidden = true;
    finTexto.textContent = SITE.agradecimiento;
    const siguiente = PROYECTOS.findIndex((p) => p === proyecto) + 1;
    btnOtro.hidden = PROYECTOS.length < 2;
    btnOtro.onclick = () => {
      cerrar();
      ganchos.alOtroRobot?.(siguiente % PROYECTOS.length);
    };
    ganchos.alEnviar?.(datos);
    voz.hablar(SITE.agradecimiento);
  }

  function ocultarControl() {
    control.hidden = true;
  }
  function mostrarControl() {
    control.hidden = false;
  }

  function repetir(i) {
    if (enviado) return;
    detenerTodo();
    correr(i, false);
  }

  function detenerTodo() {
    turno++;
    resolverEspera?.({ cancelado: true });
    resolverEspera = null;
    voz.detener();
    voz.cancelarEscucha();
    ganchos.alEscuchar?.(false);
  }

  // ---------- Abrir / cerrar ----------
  function reiniciar() {
    respuestas = [];
    enviado = false;
    hoja.classList.remove('enviada');
    items.forEach((_, i) => pintarPregunta(i, 'pendiente', ''));
    fin.hidden = true;
    mostrarControl();
    control.classList.toggle('con-texto', modoTexto);
    formTexto.hidden = !modoTexto;
    lista.hidden = false;
    elegir.hidden = true;
  }

  async function abrir(p = null) {
    detenerTodo();
    reiniciar();
    mostrar(hoja);
    document.body.classList.add('con-encuesta');
    if (!p) {
      // Elegir robot tocando (no cuenta como pregunta)
      titulo.textContent = '¿Sobre qué robot quieres opinar?';
      lista.hidden = true;
      control.hidden = true;
      elegir.hidden = false;
      chips.replaceChildren(
        ...PROYECTOS.map((proy) => {
          const b = document.createElement('button');
          b.className = 'chip';
          b.style.setProperty('--acento-proyecto', proy.color);
          b.textContent = proy.nombre;
          b.addEventListener('click', () => abrir(proy));
          return b;
        }),
      );
      ganchos.alAbrir?.(null);
      voz.hablar('¿Sobre qué robot quieres opinar? Tócalo en la pantalla.');
      return;
    }
    proyecto = p;
    titulo.textContent = `3 preguntas sobre ${p.nombre}`;
    hoja.style.setProperty('--acento-proyecto', p.color);
    ganchos.alAbrir?.(p);
    correr(0, true);
  }

  async function cerrar() {
    if (hoja.hidden) return;
    detenerTodo();
    await ocultar(hoja);
    document.body.classList.remove('con-encuesta');
    ganchos.alCerrar?.();
  }

  $('#encuesta-cerrar').addEventListener('click', cerrar);
  $('#encuesta-listo').addEventListener('click', cerrar);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !hoja.hidden) cerrar();
  });

  return { abrir, cerrar, get abierta() { return !hoja.hidden; } };
}
