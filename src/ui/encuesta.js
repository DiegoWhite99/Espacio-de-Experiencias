import { PREGUNTAS, PROYECTOS, SITE } from '../config.js';
import { FRASES, inicioPreguntas } from '../guion.js';
import { $, icono } from './dom.js';
import * as voz from './voz.js';
import { clasificarSiNo, extraerRespuesta } from './interpretar.js';
import { enviarRespuestas, idUnico, modoDemo } from './envio.js';

// Errores de micrófono con los que no tiene sentido reintentar por voz
const SIN_VOZ = {
  'not-allowed': 'Permite el micrófono para responder con tu voz. Mientras tanto, puedes escribir.',
  'service-not-allowed': 'Este navegador no permite el reconocimiento de voz. Puedes escribir.',
  'audio-capture': 'No encontramos un micrófono. Puedes escribir tu respuesta.',
  'no-soportado': 'Este navegador no reconoce la voz (usa Chrome o Safari). Puedes escribir.',
  'requiere-https': 'El micrófono necesita una conexión segura (https). Puedes escribir.',
  network: 'El reconocimiento de voz necesita internet. Puedes escribir.',
};

/**
 * Las tres preguntas por voz sobre un robot: Diver las dice en voz alta,
 * se ven en pantalla y el visitante responde hablando.
 * No se piden datos personales.
 *
 * @param {{ alEscuchar?: (b:boolean)=>void, alEnviar?: (datos)=>void,
 *           alOtroRobot?: (i:number)=>void, alVolver?: ()=>void }} ganchos
 */
export function iniciarEncuesta(ganchos = {}) {
  const raiz = $('#encuesta');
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
  const btnVolver = $('#encuesta-volver');

  $('#encuesta-demo').hidden = !modoDemo();

  let proyecto = null;
  let pasos = [];
  let turno = 0;
  let textoForzado = false; // sin micrófono: respuestas escritas
  let enviado = false;
  let accionMic = null;
  let resolverEspera = null;

  // ---------- Las preguntas en pantalla ----------
  function pintarLista() {
    pasos = PREGUNTAS.map((texto) => ({ texto }));
    lista.replaceChildren(
      ...pasos.map((paso, i) => {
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
        li.querySelector('.pregunta__texto').textContent = paso.texto;
        li.querySelector('.pregunta__repetir').addEventListener('click', () => repetir(i));
        paso.li = li;
        return li;
      }),
    );
  }

  function pintarPaso(i, est, respuesta) {
    const li = pasos[i].li;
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
      hablando: ['sonido', `Saltar lo que dice ${SITE.agente}`],
      escuchando: ['detener', 'Terminar mi respuesta'],
      esperando: ['microfono', 'Responder con mi voz'],
      enviando: ['sonido', 'Enviando'],
    };
    const [ic, etiqueta] = etiquetas[nombre] || ['microfono', 'Micrófono'];
    mic.innerHTML = icono(ic);
    mic.setAttribute('aria-label', etiqueta);
    mic.disabled = nombre === 'enviando';
    saltar.hidden = nombre !== 'esperando' || textoForzado;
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

  function mostrarTexto(visible) {
    formTexto.hidden = !visible;
    control.classList.toggle('con-texto', visible);
    if (visible) campoTexto.focus({ preventScroll: true });
  }

  // ---------- Diver habla ----------
  async function diverDice(texto, miTurno) {
    if (miTurno !== turno || !texto) return;
    ponerEstado('hablando', `${SITE.agente} está hablando… (toca para saltar)`);
    accionMic = () => voz.detener();
    await voz.hablar(texto);
  }

  // ---------- Una respuesta (voz, o escrita si no hay micrófono) ----------
  async function obtenerRespuesta(i, { automatico, escrito }) {
    if (escrito) {
      mostrarTexto(true);
      ponerEstado('esperando', 'Escribe tu respuesta y toca enviar');
      accionMic = null;
      return new Promise((r) => (resolverEspera = r));
    }
    mostrarTexto(false);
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
    const r = await voz.escuchar({ largo: true, alParcial: (t) => pintarPaso(i, 'activa', t) });
    ganchos.alEscuchar?.(false);
    return r;
  }

  async function hacerPregunta(i, miTurno) {
    pintarPaso(i, 'activa', '');
    let frase = pasos[i].texto;
    let fallos = 0;
    let escrito = textoForzado;
    for (;;) {
      if (frase) await diverDice(frase, miTurno);
      if (miTurno !== turno) return null;
      // Dos intentos automáticos; después, el visitante toca el micrófono
      const r = await obtenerRespuesta(i, { automatico: fallos < 2, escrito });
      if (miTurno !== turno || r.cancelado) return null;

      if (r.texto) {
        const resultado = extraerRespuesta(r.texto);
        if (resultado.ok) {
          mostrarTexto(false);
          pintarPaso(i, 'lista', resultado.valor);
          return { valor: resultado.valor };
        }
      } else if (r.saltar) {
        pintarPaso(i, 'lista', 'Sin respuesta');
        return { valor: '' };
      } else if (SIN_VOZ[r.error]) {
        textoForzado = true;
        escrito = true;
        estado.textContent = SIN_VOZ[r.error];
        frase = null;
        continue;
      }
      fallos++;
      frase = fallos < 2 ? FRASES.noEscuche : null;
    }
  }

  // ---------- Flujo completo ----------
  async function correr(desde = 0, presentar = true) {
    const miTurno = ++turno;
    if (presentar) await diverDice(inicioPreguntas(proyecto), miTurno);
    for (let i = desde; i < pasos.length; i++) {
      if (pasos[i].respondido && i !== desde) continue;
      const r = await hacerPregunta(i, miTurno);
      if (!r) return;
      pasos[i].respondido = true;
      pasos[i].valor = r.valor;
    }
    if (miTurno === turno) await terminar(miTurno);
  }

  async function terminar(miTurno, datosPrevios = null) {
    ponerEstado('enviando', 'Guardando tus respuestas…');
    accionMic = null;
    const respuestas = pasos.map((p) => p.valor || '');
    const datos = datosPrevios ?? {
      id: idUnico(),
      fecha: new Date().toISOString(),
      robot: proyecto.nombre,
      preguntas: [...PREGUNTAS],
      respuestas,
      compraria: clasificarSiNo(respuestas[2] || ''),
      origen: textoForzado ? 'texto' : 'voz',
    };
    try {
      await enviarRespuestas(datos);
    } catch (err) {
      console.error('[Respuestas]', err);
      if (miTurno !== turno) return;
      mostrarFin('error', FRASES.errorEnvio, { otro: false, reintentar: true });
      btnReintentar.onclick = () => {
        fin.hidden = true;
        control.hidden = false;
        terminar(turno, datos);
      };
      voz.hablar(FRASES.errorEnvio);
      return;
    }
    if (miTurno !== turno) return;
    enviado = true;
    raiz.classList.add('enviada');
    mostrarFin('ok', SITE.agradecimiento, { otro: PROYECTOS.length > 1, reintentar: false });
    ganchos.alEnviar?.(datos);
    voz.hablar(FRASES.gracias);
  }

  function mostrarFin(tipo, texto, { otro, reintentar }) {
    control.hidden = true;
    fin.hidden = false;
    fin.dataset.estado = tipo;
    finTexto.textContent = texto;
    btnReintentar.hidden = !reintentar;
    btnOtro.hidden = !otro;
    const siguiente = (PROYECTOS.indexOf(proyecto) + 1) % PROYECTOS.length;
    btnOtro.onclick = () => ganchos.alOtroRobot?.(siguiente);
  }
  btnVolver.addEventListener('click', () => ganchos.alVolver?.());

  function repetir(i) {
    if (enviado) return;
    detener();
    correr(i, false);
  }

  /** Detiene la conversación (al salir de la diapositiva). */
  function detener() {
    turno++;
    resolverEspera?.({ cancelado: true });
    resolverEspera = null;
    accionMic = null;
    voz.detener();
    voz.cancelarEscucha();
    ganchos.alEscuchar?.(false);
  }

  /** Muestra la diapositiva: elegir robot (si no hay) o empezar las preguntas. */
  function iniciar(p = null) {
    detener();
    enviado = false;
    raiz.classList.remove('enviada');
    fin.hidden = true;
    mostrarTexto(false);
    if (!p) {
      proyecto = null;
      titulo.textContent = '¿Sobre qué robot quieres opinar?';
      lista.hidden = true;
      control.hidden = true;
      elegir.hidden = false;
      chips.replaceChildren(
        ...PROYECTOS.map((proy) => {
          const b = document.createElement('button');
          b.className = 'chip';
          b.style.setProperty('--acento-proyecto', proy.color);
          b.innerHTML = `<span class="chip__punto"></span>${proy.nombre}`;
          b.addEventListener('click', () => iniciar(proy));
          return b;
        }),
      );
      voz.hablar(FRASES.elegirRobot);
      return;
    }
    proyecto = p;
    raiz.style.setProperty('--acento-proyecto', p.color);
    titulo.textContent = `Tu opinión sobre ${p.nombre}`;
    elegir.hidden = true;
    lista.hidden = false;
    control.hidden = false;
    pintarLista();
    correr(0, true);
  }

  return { iniciar, detener };
}
