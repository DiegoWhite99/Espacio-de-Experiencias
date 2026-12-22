import './styles.css';
import { SITE, PROYECTOS } from './config.js';
import { FRASES, presentacionRobot, todasLasFrases } from './guion.js';
import { $, $$, esperar, icono, mostrar, ocultar, pintarIconos, movimientoReducido } from './ui/dom.js';
import * as voz from './ui/voz.js';
import { iniciarEncuesta } from './ui/encuesta.js';
import { despertarServidor, enviarPendientes } from './ui/envio.js';

/* ---------------------------------------------------------------
 *  Presentación plana con diapositivas:
 *    Bienvenida → un robot por diapositiva → Tu opinión (por voz)
 *  Diver (3D) es el presentador: viaja al lugar que le reserva cada diapositiva.
 * --------------------------------------------------------------- */

pintarIconos();
const TEXTOS = { laboratorio: SITE.laboratorio, agente: SITE.agente, titulo: SITE.titulo };
for (const el of $$('[data-texto]')) el.textContent = TEXTOS[el.dataset.texto] ?? el.textContent;
document.title = `${SITE.titulo} · ${SITE.laboratorio}`;

const ui = {
  presentacion: $('#presentacion'),
  pista: $('#diapositivas'),
  diverLugar: $('#diver-lugar'),
  globo: $('#globo'),
  globoTexto: $('#globo-texto'),
  globoLector: $('#globo-lector'),
  acciones: $('#bienvenida-acciones'),
  btnComenzar: $('#btn-comenzar'),
  btnSonido: $('#btn-sonido'),
  btnOpinar: $('#btn-opinar'),
  puntos: $('#puntos'),
  anterior: $('#btn-anterior'),
  siguiente: $('#btn-siguiente'),
  aviso: $('#aviso'),
};

// Debe coincidir con la media query de columnas en styles.css
const COLUMNAS = matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 540px)');

// ---------------------------------------------------------------
//  Diapositivas de los robots (desde la plantilla)
// ---------------------------------------------------------------
const plantilla = $('#plantilla-robot');
const preguntasDiapo = $('.diapositiva--preguntas');
const robots = PROYECTOS.map((p, i) => {
  const nodo = plantilla.content.firstElementChild.cloneNode(true);
  const num = String(i + 1).padStart(2, '0');
  nodo.style.setProperty('--acento-proyecto', p.color);
  nodo.setAttribute('aria-label', p.nombre);
  $('.robot__escenario', nodo).style.setProperty('--acento-proyecto', p.color);
  $('.robot__numero', nodo).textContent = num;
  $('.robot__visor', nodo).setAttribute('aria-label', `Modelo 3D de ${p.nombre}. Arrastra para girarlo.`);
  $('.robot__kicker', nodo).textContent = `Robot ${num} de ${String(PROYECTOS.length).padStart(2, '0')}`;
  $('.robot__nombre', nodo).textContent = p.nombre;
  $('.robot__subtitulo', nodo).textContent = p.subtitulo || '';
  $('.robot__descripcion', nodo).textContent = p.descripcion;
  $('.etiquetas', nodo).replaceChildren(...(p.etiquetas || []).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  if (p.modos?.length) {
    const modos = $('.modos', nodo);
    modos.hidden = false;
    modos.replaceChildren(
      ...p.modos.map((m) => {
        const li = document.createElement('li');
        li.style.setProperty('--color-modo', m.color || p.color);
        li.append(Object.assign(document.createElement('strong'), { textContent: m.nombre }), Object.assign(document.createElement('span'), { textContent: m.detalle }));
        return li;
      }),
    );
  }
  if (p.foto) {
    const boton = $('.robot__foto', nodo);
    boton.hidden = false;
    $('img', boton).src = p.foto.replace(/(\.\w+)$/, '-mini$1');
    boton.setAttribute('aria-label', `Ver foto de ${p.nombre}`);
    boton.addEventListener('click', () => verFoto(p));
  }
  $('.robot__opinar', nodo).addEventListener('click', () => irAPreguntas(p));
  $('.robot__escuchar', nodo).addEventListener('click', () => alternarEscuchar(i));
  ui.pista.insertBefore(nodo, preguntasDiapo);
  $('.robot__escuchar', nodo).setAttribute('aria-label', 'Escuchar la presentación');
  return { nodo, visor: $('.robot__visor', nodo), escuchar: $('.robot__escuchar', nodo) };
});
pintarIconos();

const diapositivas = $$('.diapositiva', ui.pista);
const ULTIMA = diapositivas.length - 1;
const tipo = (i) => diapositivas[i]?.dataset.tipo;
const robotDe = (i) => (tipo(i) === 'robot' ? i - 1 : -1);

let actual = 0;
let iniciado = false;
let diver = null;
let proyectoParaOpinar = null;
let yaPresento = false;
let turnoDiapositiva = 0;

// ---------------------------------------------------------------
//  Conversación por voz (diapositiva «Tu opinión»)
// ---------------------------------------------------------------
const encuesta = iniciarEncuesta({
  alEscuchar: (escuchando) => diver && (diver.escuchando = escuchando),
  alEnviar: () => diver?.celebrar(),
  alOtroRobot: (i) => encuesta.iniciar(PROYECTOS[i]),
  alVolver: () => irA(1),
});

function irAPreguntas(proyecto = null) {
  proyectoParaOpinar = proyecto;
  if (actual === ULTIMA) encuesta.iniciar(proyecto);
  else irA(ULTIMA);
}
ui.btnOpinar.addEventListener('click', () => irAPreguntas(robotDe(actual) >= 0 ? PROYECTOS[robotDe(actual)] : null));

// ---------------------------------------------------------------
//  Navegación
// ---------------------------------------------------------------
ui.puntos.replaceChildren(
  ...diapositivas.map((d, i) => {
    const b = document.createElement('button');
    b.className = 'punto';
    b.setAttribute('aria-label', d.getAttribute('aria-label'));
    b.addEventListener('click', () => irA(i));
    return b;
  }),
);
ui.anterior.addEventListener('click', () => irA(actual - 1));
ui.siguiente.addEventListener('click', () => irA(actual + 1));

function pintarNavegacion() {
  ui.pista.style.transform = `translateX(${-actual * 100}%)`;
  diapositivas.forEach((d, i) => {
    d.classList.toggle('activa', i === actual);
    d.inert = i !== actual;
  });
  $$('.punto', ui.puntos).forEach((b, i) => {
    b.classList.toggle('activo', i === actual);
    b.setAttribute('aria-current', i === actual ? 'step' : 'false');
  });
  ui.anterior.disabled = actual === 0;
  ui.siguiente.disabled = actual === ULTIMA;
  document.body.dataset.diapositiva = tipo(actual);
}

function irA(i) {
  i = Math.max(0, Math.min(ULTIMA, i));
  if (!iniciado) return;
  const anterior = actual;
  const cambio = i !== anterior;
  actual = i;
  const turno = ++turnoDiapositiva;
  pintarNavegacion();
  posicionarDiver();

  if (cambio) {
    turnoGlobo++;
    voz.detener();
    if (tipo(anterior) === 'preguntas') encuesta.detener();
  }
  if (diver) {
    diver.escuchando = false;
    diver.presentando = tipo(i) === 'robot' ? 1 : 0;
  }

  if (tipo(i) === 'robot') {
    if (cambio) {
      esperar(movimientoReducido() ? 100 : 750).then(() => turno === turnoDiapositiva && voz.hablar(presentacionRobot(PROYECTOS[robotDe(i)])));
      if (!sessionStorage.getItem('pista-girar')) {
        sessionStorage.setItem('pista-girar', '1');
        setTimeout(() => avisar('Arrastra el robot para girarlo · desliza para cambiar'), 1800);
      }
    }
  } else if (tipo(i) === 'preguntas') {
    const proyecto = proyectoParaOpinar;
    proyectoParaOpinar = null;
    esperar(cambio && !movimientoReducido() ? 550 : 0).then(() => turno === turnoDiapositiva && encuesta.iniciar(proyecto));
  } else if (tipo(i) === 'bienvenida' && cambio) {
    diver?.saludar();
    decir(FRASES.queHacer, accionesMenu());
  }
}

// Deslizar con el dedo (o arrastrar con el mouse) para cambiar de diapositiva
let gesto = null;
ui.presentacion.addEventListener('pointerdown', (e) => {
  if (!iniciado || e.button > 0 || e.target.closest('input, textarea, .robot__visor')) return;
  gesto = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null, dx: 0 };
});
ui.presentacion.addEventListener('pointermove', (e) => {
  if (!gesto || e.pointerId !== gesto.id) return;
  const dx = e.clientX - gesto.x;
  const dy = e.clientY - gesto.y;
  if (gesto.horizontal === null && Math.hypot(dx, dy) > 10) {
    gesto.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
    if (gesto.horizontal) {
      ui.pista.classList.add('arrastrando');
      ui.presentacion.setPointerCapture(e.pointerId);
    }
  }
  if (!gesto.horizontal) return;
  // En los extremos, el arrastre ofrece resistencia
  const borde = (actual === 0 && dx > 0) || (actual === ULTIMA && dx < 0);
  gesto.dx = borde ? dx * 0.3 : dx;
  ui.pista.style.transform = `translateX(calc(${-actual * 100}% + ${gesto.dx}px))`;
});
function terminarGesto(e) {
  if (!gesto || e.pointerId !== gesto.id) return;
  const { horizontal, dx } = gesto;
  gesto = null;
  if (!horizontal) return;
  ui.pista.classList.remove('arrastrando');
  const umbral = Math.min(90, ui.presentacion.clientWidth * 0.18);
  if (dx < -umbral && actual < ULTIMA) irA(actual + 1);
  else if (dx > umbral && actual > 0) irA(actual - 1);
  else pintarNavegacion();
}
ui.presentacion.addEventListener('pointerup', terminarGesto);
ui.presentacion.addEventListener('pointercancel', terminarGesto);

document.addEventListener('keydown', (e) => {
  if (!iniciado || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') irA(actual + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') irA(actual - 1);
  else if (e.key === 'Home') irA(0);
  else if (e.key === 'End') irA(ULTIMA);
});

// ---------------------------------------------------------------
//  Diver viaja al lugar que le reserva cada diapositiva
// ---------------------------------------------------------------
function posicionarDiver(sinTransicion = false) {
  const diapo = diapositivas[actual];
  const ancla = $('.ancla-diver', diapo);
  const rd = diapo.getBoundingClientRect();
  const ra = ancla.getBoundingClientRect();
  const rp = ui.presentacion.getBoundingClientRect();
  // Posición final (cuando la diapositiva termine de llegar)
  const izquierda = rp.left + (ra.left - rd.left);
  const arriba = rp.top + (ra.top - rd.top);
  const el = ui.diverLugar;
  el.classList.toggle('sin-transicion', sinTransicion || movimientoReducido());
  Object.assign(el.style, { left: `${izquierda}px`, top: `${arriba}px`, width: `${ra.width}px`, height: `${ra.height}px` });
}
let temporizadorResize;
addEventListener('resize', () => {
  clearTimeout(temporizadorResize);
  posicionarDiver(true);
  temporizadorResize = setTimeout(() => posicionarDiver(true), 200);
});
COLUMNAS.addEventListener('change', () => posicionarDiver(true));

// La cabeza de Diver sigue el dedo o el mouse
addEventListener('pointermove', (e) => {
  if (!diver) return;
  const r = ui.diverLugar.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height * 0.25;
  diver.puntero.set(
    Math.max(-1, Math.min(1, (e.clientX - cx) / (innerWidth * 0.5))),
    Math.max(-1, Math.min(1, -(e.clientY - cy) / (innerHeight * 0.5))),
  );
});

// Tocar a Diver
let fraseToque = 0;
ui.diverLugar.addEventListener('click', () => {
  diver?.saludar();
  if (!iniciado || tipo(actual) === 'preguntas') return;
  const texto = FRASES.toques[fraseToque++ % FRASES.toques.length];
  if (tipo(actual) === 'bienvenida') decir(texto, accionesMenu());
  else {
    voz.hablar(texto);
    avisar(texto);
  }
});

// ---------------------------------------------------------------
//  Globo de diálogo de la bienvenida (texto que se escribe + voz)
// ---------------------------------------------------------------
let turnoGlobo = 0;

function escribir(texto, turno) {
  return new Promise((resolve) => {
    if (movimientoReducido()) {
      ui.globoTexto.textContent = texto;
      return resolve();
    }
    let i = 0;
    const paso = () => {
      if (turno !== turnoGlobo) return resolve();
      i = Math.min(texto.length, i + 2);
      ui.globoTexto.textContent = texto.slice(0, i);
      if (i >= texto.length) return resolve();
      setTimeout(paso, 26);
    };
    paso();
  });
}

function pintarAcciones(acciones) {
  ui.acciones.replaceChildren(
    ...acciones.map((a) => {
      const b = document.createElement('button');
      b.className = `btn ${a.primario ? 'btn--primario' : 'btn--secundario'}`;
      b.innerHTML = `${a.icono ? icono(a.icono) : ''}<span>${a.texto}</span>`;
      b.addEventListener('click', a.alHacer);
      return b;
    }),
  );
}

const accionesMenu = () => [
  { texto: 'Ver los robots', icono: 'play', primario: true, alHacer: () => irA(1) },
  { texto: 'Opinar con mi voz', icono: 'microfono', alHacer: () => irAPreguntas() },
];

async function decir(texto, acciones, { hablar = true } = {}) {
  const turno = ++turnoGlobo;
  ui.globoLector.textContent = texto;
  if (acciones) pintarAcciones(acciones);
  const vozTermina = hablar ? voz.hablar(texto) : Promise.resolve();
  await escribir(texto, turno);
  return { turno, vozTermina };
}

async function secuenciaSaludo() {
  const lineas = SITE.saludo;
  pintarAcciones([{ texto: 'Saltar saludo', icono: 'derecha', alHacer: () => irA(1) }]);
  for (let i = 0; i < lineas.length; i++) {
    const { turno, vozTermina } = await decir(lineas[i]);
    if (turno !== turnoGlobo) return;
    await vozTermina;
    const sinVoz = voz.estaSilenciado();
    await esperar(sinVoz ? Math.max(1800, lineas[i].length * 55) : 300);
    if (turno !== turnoGlobo) return;
  }
  const turno = turnoGlobo;
  pintarAcciones(accionesMenu());
  // La primera vez, Diver pasa solo a presentar el primer robot
  if (!yaPresento) {
    yaPresento = true;
    await esperar(1200);
    if (turno === turnoGlobo && actual === 0) irA(1);
  }
}

// ---------------------------------------------------------------
//  Sonido
// ---------------------------------------------------------------
function pintarSonido() {
  const off = voz.estaSilenciado();
  ui.btnSonido.innerHTML = icono(off ? 'silencio' : 'sonido');
  ui.btnSonido.setAttribute('aria-pressed', String(off));
  ui.btnSonido.setAttribute('aria-label', off ? 'Activar la voz de Diver' : 'Silenciar a Diver');
}
ui.btnSonido.addEventListener('click', () => {
  voz.setSilenciado(!voz.estaSilenciado());
  pintarSonido();
  avisar(voz.estaSilenciado() ? 'Diver en silencio' : 'Voz de Diver activada');
});
pintarSonido();

let hablandoAhora = false;
voz.alCambiarHabla((hablando) => {
  hablandoAhora = hablando;
  if (diver) diver.hablando = hablando;
  ui.globo.classList.toggle('hablando', hablando);
  robots.forEach((r, i) => {
    const activo = hablando && robotDe(actual) === i;
    r.escuchar.innerHTML = `${icono(activo ? 'detener' : 'sonido')}<span>${activo ? 'Detener' : 'Escuchar'}</span>`;
    r.escuchar.setAttribute('aria-label', activo ? 'Detener a Diver' : 'Escuchar la presentación');
  });
});

function alternarEscuchar(i) {
  if (hablandoAhora) return voz.detener();
  if (voz.estaSilenciado()) {
    voz.setSilenciado(false);
    pintarSonido();
  }
  voz.hablar(presentacionRobot(PROYECTOS[i]));
}

// ---------------------------------------------------------------
//  Modelos 3D (Diver y robots) en un solo lienzo
// ---------------------------------------------------------------
function progreso(valor) {
  $('.carga__barra', ui.btnComenzar).style.transform = `scaleX(${valor})`;
}

function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

async function arrancar3D() {
  try {
    if (!webglDisponible()) throw new Error('WebGL no disponible');
    progreso(0.15);
    const vistas = await import('./scene/vistas.js');
    const { Visor3D } = await import('./scene/Visor3D.js');
    progreso(0.5);
    const visor = new Visor3D($('#lienzo3d'));
    diver = vistas.crearVistaDiver(visor, ui.diverLugar);
    diver.nivelVoz = voz.nivelVoz;
    diver.hablando = hablandoAhora;
    // En celular Diver queda abajo a la izquierda del robot: el robot se corre a la derecha
    const desplazarX = () => (COLUMNAS.matches ? 0 : 0.13);
    const cargas = robots.map((r, i) => vistas.crearVistaRobot(visor, r.visor, PROYECTOS[i], i, { desplazarX }).listo);
    let hechos = 0;
    cargas.forEach((p) => p.then(() => progreso(0.5 + (0.5 * ++hechos) / cargas.length)));
    visor.iniciar();
    await Promise.all(cargas);
  } catch (err) {
    console.error('[3D]', err);
    modoSinWebGL();
  }
}

/** Si el equipo no puede mostrar 3D: foto de Diver e imágenes de los robots. */
function modoSinWebGL() {
  $('#lienzo3d').hidden = true;
  $('.diver-lugar__respaldo').hidden = false;
  robots.forEach((r, i) => {
    const p = PROYECTOS[i];
    const el = p.imagen ? Object.assign(document.createElement('img'), { src: p.imagen, alt: p.nombre }) : Object.assign(document.createElement('p'), { textContent: 'Vista 3D no disponible en este navegador' });
    el.className = 'robot__respaldo';
    r.visor.append(el);
    $('.robot__pista', r.nodo).hidden = true;
  });
}

// ---------------------------------------------------------------
//  Inicio
// ---------------------------------------------------------------
document.body.classList.add('sin-iniciar');
pintarNavegacion();
posicionarDiver(true);
requestAnimationFrame(() => posicionarDiver(true));
document.fonts?.ready.then(() => posicionarDiver(true));

// «Comenzar» se activa con la voz lista; el 3D puede terminar de cargar después (máx. 5 s de espera)
Promise.all([Promise.race([arrancar3D(), esperar(5000)]), voz.cargarVoces()]).then(() => {
  ui.btnComenzar.disabled = false;
  $('.btn__texto', ui.btnComenzar).textContent = 'Comenzar';
  ui.btnComenzar.insertAdjacentHTML('afterbegin', icono('play'));
});

// Respuestas que quedaron sin enviar en una visita anterior (sin conexión)
enviarPendientes();

ui.btnComenzar.addEventListener('click', () => {
  voz.desbloquear(); // el audio solo se activa con un toque del usuario
  despertarServidor();
  voz.precargar([...SITE.saludo, ...PROYECTOS.map(presentacionRobot)]);
  // El resto de frases (preguntas, etc.) un poco después, para no frenar el saludo
  setTimeout(() => voz.precargar(todasLasFrases()), 2500);
  iniciado = true;
  document.body.classList.remove('sin-iniciar');
  diver?.saludar();
  secuenciaSaludo();
});

// ---------------------------------------------------------------
//  Foto real del robot
// ---------------------------------------------------------------
const dialogoFoto = $('#foto-dialogo');
function verFoto(p) {
  $('img', dialogoFoto).src = p.foto;
  $('img', dialogoFoto).alt = `Foto de ${p.nombre}`;
  $('.foto-dialogo__pie', dialogoFoto).textContent = p.nombre;
  dialogoFoto.showModal();
}
$('.foto-dialogo__cerrar', dialogoFoto).addEventListener('click', () => dialogoFoto.close());
// Tocar fuera de la foto la cierra
dialogoFoto.addEventListener('click', (e) => e.target === dialogoFoto && dialogoFoto.close());

// ---------------------------------------------------------------
//  Avisos breves
// ---------------------------------------------------------------
let temporizadorAviso;
function avisar(texto) {
  ui.aviso.textContent = texto;
  mostrar(ui.aviso);
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => ocultar(ui.aviso), 3800);
}
