import { FORMULARIO, PROYECTOS, SITE } from '../config.js';
import { $, esperar, icono, mostrar, ocultar } from './dom.js';
import { crearDictado, estadoDictado } from './voz.js';

const MENSAJES_ERROR_DICTADO = {
  'not-allowed': 'Permite el uso del micrófono para poder dictar.',
  'service-not-allowed': 'Tu navegador no permite el dictado aquí. Puedes escribir tu mensaje.',
  'no-speech': 'No te escuché. Toca el micrófono e inténtalo de nuevo.',
  'audio-capture': 'No encontramos un micrófono en tu dispositivo.',
  network: 'El dictado necesita conexión a internet.',
  inicio: 'No se pudo iniciar el micrófono. Inténtalo de nuevo.',
};

/**
 * Caja de participación: el visitante escribe o habla su mensaje.
 * @param {{ alAbrir?:()=>void, alCerrar?:()=>void, alEnviar?:(datos)=>void }} ganchos
 */
export function iniciarFormulario({ alAbrir, alCerrar, alEnviar } = {}) {
  const modal = $('#modal');
  const caja = $('.modal__caja', modal);
  const form = $('#formulario');
  const vistaForm = $('#form-vista');
  const vistaGracias = $('#gracias-vista');
  const selectProyecto = form.elements.proyecto;
  const mensaje = form.elements.mensaje;
  const btnMic = $('#btn-microfono');
  const estadoMic = $('#dictado-estado');
  const error = $('#form-error');
  const btnEnviar = $('#btn-enviar');
  let usoVoz = false;
  let usoTexto = false;
  let foco = null;

  $('#texto-autorizacion').textContent = FORMULARIO.textoAutorizacion;
  $('#modo-demo').hidden = !(FORMULARIO.tipo === 'local' || !FORMULARIO.endpoint);
  for (const p of PROYECTOS) selectProyecto.add(new Option(p.nombre, p.id));
  selectProyecto.add(new Option('El espacio en general', 'general'));

  // ---------- Dictado por voz ----------
  const estado = estadoDictado();
  const dictado = crearDictado({
    alTexto: (texto) => {
      mensaje.value = texto.slice(0, mensaje.maxLength);
      mensaje.scrollTop = mensaje.scrollHeight;
      usoVoz = true;
    },
    alEstado: (e) => {
      const activo = e === 'escuchando';
      btnMic.classList.toggle('activo', activo);
      btnMic.setAttribute('aria-pressed', String(activo));
      btnMic.setAttribute('aria-label', activo ? 'Detener dictado' : 'Hablar para dictar');
      btnMic.innerHTML = icono(activo ? 'detener' : 'microfono');
      estadoMic.textContent = activo ? 'Escuchando… habla ahora' : '';
      estadoMic.classList.toggle('activo', activo);
    },
    alError: (codigo) => {
      if (codigo === 'aborted') return;
      estadoMic.textContent = MENSAJES_ERROR_DICTADO[codigo] || 'No se pudo usar el dictado. Puedes escribir tu mensaje.';
      estadoMic.classList.remove('activo');
    },
  });

  if (!dictado) {
    btnMic.disabled = true;
    btnMic.title =
      estado === 'requiere-https'
        ? 'El dictado por voz necesita una conexión segura (https)'
        : 'Tu navegador no permite dictado: usa el micrófono de tu teclado';
    $('#ayuda-mensaje').textContent =
      estado === 'requiere-https'
        ? 'El dictado necesita https. Mientras tanto, escribe o usa el micrófono del teclado.'
        : 'Tip: también puedes usar el micrófono de tu teclado para dictar.';
  }

  btnMic.addEventListener('click', () => {
    if (!dictado) return;
    if (dictado.escuchando) dictado.detener();
    else dictado.iniciar(mensaje.value);
  });
  mensaje.addEventListener('input', () => (usoTexto = true));

  // ---------- Abrir / cerrar ----------
  function abrir(proyectoId) {
    foco = document.activeElement;
    if (proyectoId) selectProyecto.value = proyectoId;
    vistaForm.hidden = false;
    vistaGracias.hidden = true;
    error.textContent = '';
    mostrar(modal);
    document.body.classList.add('con-modal');
    caja.focus({ preventScroll: true });
    alAbrir?.();
  }

  async function cerrar() {
    if (modal.hidden) return;
    dictado?.detener();
    await ocultar(modal);
    document.body.classList.remove('con-modal');
    foco?.focus?.({ preventScroll: true });
    alCerrar?.();
  }

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar]')) cerrar();
  });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') cerrar();
    if (e.key === 'Tab') atraparFoco(e, caja);
  });

  // ---------- Validar y enviar ----------
  function marcar(campo, mensajeError) {
    campo.setAttribute('aria-invalid', 'true');
    error.textContent = mensajeError;
    campo.focus();
    return false;
  }

  function validar() {
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    const { nombre, correo, autoriza } = form.elements;
    if (nombre.value.trim().length < 2) return marcar(nombre, 'Escribe tu nombre para que Diver sepa quién eres.');
    if (correo.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.value.trim()))
      return marcar(correo, 'Revisa tu correo: parece que tiene un error.');
    if (mensaje.value.trim().length < 3) return marcar(mensaje, 'Escribe o dicta tu mensaje.');
    if (!autoriza.checked) return marcar(autoriza, 'Necesitamos tu autorización para guardar tus datos.');
    return true;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!validar()) return;
    dictado?.detener();

    const proyecto = PROYECTOS.find((p) => p.id === selectProyecto.value);
    const datos = {
      fecha: new Date().toISOString(),
      nombre: form.elements.nombre.value.trim(),
      correo: form.elements.correo.value.trim(),
      proyecto: proyecto ? proyecto.nombre : 'General',
      mensaje: mensaje.value.trim(),
      origen: usoVoz && usoTexto ? 'voz+texto' : usoVoz ? 'voz' : 'texto',
      autoriza: form.elements.autoriza.checked,
    };

    // Campo trampa anti-spam: los humanos no lo ven
    if (form.elements.sitio_web.value) return mostrarGracias(datos);

    btnEnviar.disabled = true;
    btnEnviar.classList.add('cargando');
    try {
      await enviar(datos);
      mostrarGracias(datos);
    } catch (err) {
      console.error('[Formulario]', err);
      error.textContent = 'No pudimos enviar tu mensaje. Revisa tu conexión e inténtalo de nuevo.';
    } finally {
      btnEnviar.disabled = false;
      btnEnviar.classList.remove('cargando');
    }
  });

  function mostrarGracias(datos) {
    $('#gracias-texto').textContent = `${datos.nombre.split(' ')[0]}, ${SITE.agradecimiento.charAt(0).toLowerCase()}${SITE.agradecimiento.slice(1)}`;
    vistaForm.hidden = true;
    vistaGracias.hidden = false;
    caja.focus({ preventScroll: true });
    form.reset();
    usoVoz = usoTexto = false;
    alEnviar?.(datos);
  }

  return { abrir, cerrar };
}

/** Envía la participación según la configuración. */
async function enviar(datos) {
  const { tipo, endpoint } = FORMULARIO;

  if (tipo === 'local' || !endpoint) {
    const clave = 'divergency-participaciones';
    const guardadas = JSON.parse(localStorage.getItem(clave) || '[]');
    guardadas.push(datos);
    localStorage.setItem(clave, JSON.stringify(guardadas));
    console.info(`[Formulario] Modo demo: guardado solo en este navegador (${guardadas.length} en total).`, datos);
    await esperar(700);
    return;
  }

  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 15000);
  try {
    if (tipo === 'google-script') {
      // text/plain evita la verificación CORS previa; Apps Script lee e.postData.contents
      await fetch(endpoint, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(datos),
        signal: control.signal,
      });
      return;
    }
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(datos),
      signal: control.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  } finally {
    clearTimeout(limite);
  }
}

function atraparFoco(e, contenedor) {
  const enfocables = [...contenedor.querySelectorAll('button:not([disabled]), input:not([tabindex="-1"]), select, textarea, a[href]')]
    .filter((el) => el.offsetParent !== null);
  if (!enfocables.length) return;
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  if (e.shiftKey && (document.activeElement === primero || document.activeElement === contenedor)) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && document.activeElement === ultimo) {
    e.preventDefault();
    primero.focus();
  }
}
