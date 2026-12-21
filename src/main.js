import './styles.css';
import { SITE, PROYECTOS } from './config.js';
import { $, $$, esperar, icono, mostrar, ocultar, pintarIconos, movimientoReducido } from './ui/dom.js';
import * as voz from './ui/voz.js';
import { iniciarEncuesta } from './ui/encuesta.js';

// ---------------------------------------------------------------
//  Textos desde la configuración
// ---------------------------------------------------------------
pintarIconos();
const TEXTOS = { laboratorio: SITE.laboratorio, agente: SITE.agente, titulo: SITE.titulo };
for (const el of $$('[data-texto]')) el.textContent = TEXTOS[el.dataset.texto] ?? el.textContent;
document.title = `${SITE.titulo} · ${SITE.laboratorio}`;

const ui = {
  inicio: $('#inicio'),
  btnEntrar: $('#btn-entrar'),
  carga: $('.carga'),
  barraCarga: $('.carga__barra'),
  errorInicio: $('#inicio-error'),
  barra: $('#barra'),
  btnSonido: $('#btn-sonido'),
  dialogo: $('#dialogo'),
  dialogoTexto: $('#dialogo-texto'),
  dialogoLector: $('#dialogo-lector'),
  dialogoAcciones: $('#dialogo-acciones'),
  panel: $('#panel'),
  nav: $('#navegacion'),
  puntos: $('#nav-puntos'),
  aviso: $('#aviso'),
};

// Debe coincidir con las media queries del panel lateral en styles.css
const PANEL_LATERAL = matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 540px)');

let exp = null;
let estado = 'carga'; // 'intro' | 'proyecto'
let actual = -1;
let saludoTerminado = false;
let turnoPresentacion = 0;

// ---------------------------------------------------------------
//  Tres preguntas por voz
// ---------------------------------------------------------------
const encuesta = iniciarEncuesta({
  alAbrir: (proyecto) => {
    // Diver se va junto al robot sobre el que se pregunta
    dlg.turno++;
    turnoPresentacion++;
    ocultar(ui.dialogo);
    ocultar(ui.panel);
    ocultar(ui.nav);
    if (proyecto) {
      const i = PROYECTOS.indexOf(proyecto);
      if (estado !== 'proyecto' || actual !== i) {
        estado = 'proyecto';
        actual = i;
        llenarPanel(i);
        actualizarNav();
        exp.irA(i);
      }
    }
    actualizarMarco();
  },
  alEscuchar: (escuchando) => exp && (exp.diver.escuchando = escuchando),
  alEnviar: () => exp?.diver.celebrar(),
  alOtroRobot: (i) => setTimeout(() => abrirEncuesta(PROYECTOS[i]), 350),
  alCerrar: () => {
    if (estado === 'proyecto') {
      mostrar(ui.panel);
      mostrar(ui.nav);
    } else {
      decir('¿Qué quieres hacer ahora?', accionesMenu(), { hablar: false });
    }
    actualizarMarco();
  },
});
const abrirEncuesta = (proyecto) => encuesta.abrir(proyecto ?? (actual >= 0 ? PROYECTOS[actual] : null));
$('#btn-participar').addEventListener('click', () => abrirEncuesta());
$('#panel-participar').addEventListener('click', () => abrirEncuesta(PROYECTOS[actual]));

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
if (!voz.vozDisponible()) ui.btnSonido.hidden = true;

voz.alCambiarHabla((hablando) => {
  exp?.setHablando(hablando);
  ui.dialogo.classList.toggle('hablando', hablando);
  pintarEscuchar(hablando);
});

// ---------------------------------------------------------------
//  Escena 3D
// ---------------------------------------------------------------
async function arrancar3D() {
  try {
    const { Experiencia } = await import('./scene/Experiencia.js');
    exp = new Experiencia($('#escena'), { proyectos: PROYECTOS, laboratorio: SITE.laboratorio });
    exp.addEventListener('progreso', (e) => {
      ui.barraCarga.style.transform = `scaleX(${e.detail})`;
      ui.carga.setAttribute('aria-valuenow', String(Math.round(e.detail * 100)));
    });
    exp.addEventListener('vitrina', (e) => !encuesta.abierta && irAProyecto(e.detail));
    exp.addEventListener('diver', tocarDiver);
    await exp.iniciar();
    ui.btnEntrar.disabled = false;
    ui.btnEntrar.innerHTML = `${icono('play')}Entrar a la experiencia`;
    ui.inicio.classList.add('listo');
  } catch (err) {
    console.error(err);
    ui.errorInicio.hidden = false;
    ui.errorInicio.innerHTML =
      'Tu dispositivo no pudo abrir el laboratorio 3D. Prueba desde otro navegador (Chrome o Safari) o actualízalo.';
    ui.btnEntrar.hidden = true;
    ui.carga.hidden = true;
  }
}
arrancar3D();

ui.btnEntrar.addEventListener('click', async () => {
  voz.desbloquear(); // el audio solo se puede activar con un toque del usuario
  ui.btnEntrar.disabled = true;
  await ocultar(ui.inicio);
  mostrar(ui.barra);
  exp.irA('inicio', { duracion: 2.6 });
  actualizarMarco();
  await esperar(movimientoReducido() ? 200 : 1500);
  exp.diver.saludar();
  secuenciaSaludo();
});

// ---------------------------------------------------------------
//  Diálogo de Diver (texto que se escribe + voz)
// ---------------------------------------------------------------
const dlg = { turno: 0, escribiendo: false, completar: null, siguiente: null };

function pintarAcciones(acciones) {
  ui.dialogoAcciones.replaceChildren(
    ...acciones.map((a) => {
      const b = document.createElement('button');
      b.className = `btn ${a.primario ? 'btn--primario' : 'btn--secundario'}`;
      b.innerHTML = `${a.icono ? icono(a.icono) : ''}<span>${a.texto}</span>`;
      b.addEventListener('click', a.alHacer);
      return b;
    }),
  );
}

function escribir(texto, turno) {
  return new Promise((resolve) => {
    if (movimientoReducido()) {
      ui.dialogoTexto.textContent = texto;
      return resolve();
    }
    let i = 0;
    dlg.escribiendo = true;
    dlg.completar = () => (i = texto.length);
    const paso = () => {
      if (turno !== dlg.turno) {
        dlg.escribiendo = false;
        return resolve();
      }
      i = Math.min(texto.length, i + 2);
      ui.dialogoTexto.textContent = texto.slice(0, i);
      if (i >= texto.length) {
        dlg.escribiendo = false;
        dlg.completar = null;
        return resolve();
      }
      setTimeout(paso, 28);
    };
    paso();
  });
}

async function decir(texto, acciones = [], { hablar = true } = {}) {
  const turno = ++dlg.turno;
  ui.dialogoLector.textContent = texto;
  ui.dialogoTexto.textContent = '';
  pintarAcciones(acciones);
  if (ui.dialogo.hidden) {
    mostrar(ui.dialogo);
    actualizarMarco();
  }
  const vozTermina = hablar ? voz.hablar(texto) : Promise.resolve();
  await escribir(texto, turno);
  return { turno, vozTermina };
}

const pulsarSiguiente = () => {
  if (dlg.escribiendo && dlg.completar) dlg.completar();
  else dlg.siguiente?.();
};
const esperarSiguiente = () => new Promise((r) => (dlg.siguiente = r));

const accionesMenu = () => [
  { texto: 'Ver los robots', icono: 'play', primario: true, alHacer: () => irAProyecto(0) },
  { texto: 'Opinar con mi voz', icono: 'microfono', alHacer: () => abrirEncuesta() },
];

async function secuenciaSaludo() {
  estado = 'intro';
  const lineas = SITE.saludo;
  for (let i = 0; i < lineas.length; i++) {
    const ultima = i === lineas.length - 1;
    const acciones = ultima ? accionesMenu() : [{ texto: 'Siguiente', icono: 'derecha', alHacer: pulsarSiguiente }];
    const { turno, vozTermina } = await decir(lineas[i], acciones);
    if (turno !== dlg.turno) return;
    if (ultima) break;
    const sinVoz = voz.estaSilenciado() || !voz.vozDisponible();
    const automatico = vozTermina.then(() => esperar(sinVoz ? Math.max(2000, lineas[i].length * 55) : 450));
    await Promise.race([automatico, esperarSiguiente()]);
    if (turno !== dlg.turno) return;
  }
  saludoTerminado = true;
}

// ---------------------------------------------------------------
//  Recorrido por las vitrinas
// ---------------------------------------------------------------
ui.puntos.replaceChildren(
  ...PROYECTOS.map((p, i) => {
    const b = document.createElement('button');
    b.className = 'punto';
    b.setAttribute('aria-label', `Ir a ${p.nombre}`);
    b.addEventListener('click', () => irAProyecto(i));
    return b;
  }),
);

function llenarPanel(i) {
  const p = PROYECTOS[i];
  ui.panel.style.setProperty('--acento-proyecto', p.color);
  $('#panel-kicker').textContent = `Proyecto ${String(i + 1).padStart(2, '0')} de ${String(PROYECTOS.length).padStart(2, '0')}`;
  $('#panel-nombre').textContent = p.nombre;
  $('#panel-subtitulo').textContent = p.subtitulo || '';
  $('#panel-descripcion').textContent = p.descripcion;
  $('#panel-etiquetas').replaceChildren(
    ...(p.etiquetas || []).map((t) => Object.assign(document.createElement('li'), { textContent: t })),
  );
  ui.panel.scrollTop = 0;
  ui.panel.classList.remove('expandido');
  $('#panel-mas').setAttribute('aria-expanded', 'false');
  $('#panel-mas').textContent = 'Leer más';
}

// En celular el panel arranca compacto para que Diver y la vitrina se vean
$('#panel-mas').addEventListener('click', (e) => {
  const abierto = ui.panel.classList.toggle('expandido');
  e.currentTarget.setAttribute('aria-expanded', String(abierto));
  e.currentTarget.textContent = abierto ? 'Leer menos' : 'Leer más';
  actualizarMarco();
});

function actualizarNav() {
  $$('.punto', ui.puntos).forEach((b, i) => {
    b.classList.toggle('activo', i === actual);
    b.setAttribute('aria-current', i === actual ? 'true' : 'false');
  });
}

const conPunto = (t) => (t && !/[.!?…]$/.test(t.trim()) ? `${t.trim()}.` : t || '');
const textoPresentacion = (p) => `Te presento a ${p.nombre}. ${conPunto(p.subtitulo)} ${p.descripcion}`;

function irAProyecto(i) {
  const n = PROYECTOS.length;
  i = ((i % n) + n) % n;
  const cambio = estado !== 'proyecto' || actual !== i;
  estado = 'proyecto';
  actual = i;
  saludoTerminado = true;
  dlg.turno++;
  voz.detener();
  ocultar(ui.dialogo);
  llenarPanel(i);
  mostrar(ui.panel);
  mostrar(ui.nav);
  actualizarNav();
  actualizarMarco();
  if (cambio) {
    exp.irA(i);
    presentar(i);
    if (!sessionStorage.getItem('pista-vista')) {
      sessionStorage.setItem('pista-vista', '1');
      setTimeout(() => avisar('Arrastra para girar la vista · toca otra vitrina para cambiar'), 2200);
    }
  }
}

async function presentar(i) {
  const turno = ++turnoPresentacion;
  await esperar(1100);
  if (turno !== turnoPresentacion || actual !== i || estado !== 'proyecto') return;
  voz.hablar(textoPresentacion(PROYECTOS[i]));
}

function irAInicio() {
  if (estado !== 'proyecto') return;
  estado = 'intro';
  actual = -1;
  turnoPresentacion++;
  voz.detener();
  ocultar(ui.panel);
  ocultar(ui.nav);
  actualizarNav();
  exp.irA('inicio');
  decir('¿Qué quieres hacer ahora? Puedes volver a ver los robots o dejarme un mensaje.', accionesMenu());
}

$('#nav-anterior').addEventListener('click', () => irAProyecto(actual - 1));
$('#nav-siguiente').addEventListener('click', () => irAProyecto(actual + 1));
$('#nav-inicio').addEventListener('click', irAInicio);
$('#btn-marca').addEventListener('click', () => (encuesta.abierta ? encuesta.cerrar() : irAInicio()));
$('#panel-cerrar').addEventListener('click', async () => {
  await ocultar(ui.panel);
  actualizarMarco();
  avisar('Toca la vitrina para ver de nuevo la información');
});

const btnEscuchar = $('#panel-escuchar');
function pintarEscuchar(hablando) {
  btnEscuchar.innerHTML = `${icono(hablando ? 'detener' : 'sonido')}<span>${hablando ? 'Detener' : 'Escuchar'}</span>`;
}
btnEscuchar.addEventListener('click', () => {
  if (actual < 0) return;
  if (btnEscuchar.textContent.includes('Detener')) return voz.detener();
  if (voz.estaSilenciado()) {
    voz.setSilenciado(false);
    pintarSonido();
  }
  voz.hablar(textoPresentacion(PROYECTOS[actual]));
});

// ---------------------------------------------------------------
//  Tocar a Diver
// ---------------------------------------------------------------
const FRASES_TOQUE = [
  '¡Ey, eso me hace cosquillas!',
  '¡Hola otra vez! Toca una vitrina para conocer un robot.',
  'Toca «Opinar» y respóndeme tres preguntas con tu voz.',
  '¡En el laboratorio hacemos que las cosas tomen vida!',
];
let frase = 0;
function tocarDiver() {
  exp.diver.saludar();
  if (estado === 'carga') return;
  const texto = FRASES_TOQUE[frase++ % FRASES_TOQUE.length];
  if (estado === 'intro') {
    if (saludoTerminado) decir(texto, accionesMenu());
  } else {
    voz.hablar(texto);
    avisar(texto);
  }
}

// ---------------------------------------------------------------
//  Teclado (computador)
// ---------------------------------------------------------------
document.addEventListener('keydown', (e) => {
  if (document.body.classList.contains('con-encuesta') || estado === 'carga') return;
  if (e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight') irAProyecto(estado === 'proyecto' ? actual + 1 : 0);
  else if (e.key === 'ArrowLeft') irAProyecto(estado === 'proyecto' ? actual - 1 : PROYECTOS.length - 1);
  else if (e.key === 'Home') irAInicio();
});

// ---------------------------------------------------------------
//  Utilidades de interfaz
// ---------------------------------------------------------------
let temporizadorAviso;
function avisar(texto) {
  ui.aviso.textContent = texto;
  mostrar(ui.aviso);
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => ocultar(ui.aviso), 3800);
}

/** Informa a la escena qué parte de la pantalla tapa la interfaz, para encuadrar a Diver y la vitrina en el área libre. */
function actualizarMarco() {
  requestAnimationFrame(() => {
    if (!exp) return;
    const w = innerWidth;
    const h = innerHeight;
    const lateral = PANEL_LATERAL.matches;
    const visible = (el) => !el.hidden && !el.classList.contains('saliendo');
    const marco = { arriba: visible(ui.barra) ? ui.barra.getBoundingClientRect().bottom : 0, abajo: 0, derecha: 0, izquierda: 0 };
    if (visible(ui.panel)) {
      const r = ui.panel.getBoundingClientRect();
      if (lateral) marco.derecha = w - r.left;
      else marco.abajo = Math.max(marco.abajo, h - r.top);
    }
    const hoja = $('#encuesta');
    if (visible(hoja)) {
      const r = hoja.getBoundingClientRect();
      if (lateral) marco.derecha = Math.max(marco.derecha, w - r.left);
      else marco.abajo = Math.max(marco.abajo, h - r.top);
    }
    if (visible(ui.dialogo)) marco.abajo = Math.max(marco.abajo, h - ui.dialogo.getBoundingClientRect().top);
    if (visible(ui.nav)) marco.abajo = Math.max(marco.abajo, h - ui.nav.getBoundingClientRect().top);
    exp.setMarco(marco);
  });
}
for (const el of [ui.panel, ui.dialogo, ui.nav, $('#encuesta')]) el.addEventListener('animationend', actualizarMarco);
PANEL_LATERAL.addEventListener('change', actualizarMarco);
addEventListener('resize', actualizarMarco);
