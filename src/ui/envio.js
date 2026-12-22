import { CAPTURA } from '../config.js';
import { esperar } from './dom.js';

/*
 * Envío de las respuestas.
 * Si no hay conexión, la respuesta queda guardada en el celular y se
 * reintenta sola (al volver a abrir la página o al enviar otra).
 * Cada respuesta lleva un id único: la base de datos ignora los repetidos.
 */

const PENDIENTES = 'divergency-pendientes';
// Copia de TODAS las respuestas en este celular (se ven y descargan en respuestas.html)
export const COPIA = 'divergency-respuestas';
const MAX_COPIA = 5000;

/** URL a la que se envían las respuestas ('' = modo demo). */
function destino() {
  if (CAPTURA.tipo === 'local') return '';
  if (CAPTURA.endpoint) return CAPTURA.endpoint;
  // En desarrollo, Vite reenvía /api a la API local (vite.config.js)
  if (CAPTURA.tipo === 'postgres' && import.meta.env?.DEV) return 'api/respuestas';
  return '';
}

export const modoDemo = () => !destino();

export const idUnico = () =>
  crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const leer = (clave) => {
  try {
    return JSON.parse(localStorage.getItem(clave) || '[]');
  } catch {
    return [];
  }
};
const escribir = (clave, lista, max = 50) => localStorage.setItem(clave, JSON.stringify(lista.slice(-max)));

/** Guarda (o actualiza, si es un reintento) la respuesta en la copia del celular. */
function guardarCopia(datos) {
  try {
    const lista = leer(COPIA).filter((d) => d.id !== datos.id);
    lista.push(datos);
    escribir(COPIA, lista, MAX_COPIA);
    return lista.length;
  } catch (err) {
    console.error('[Respuestas] No se pudo guardar la copia en el celular', err);
    return 0;
  }
}

async function enviarUna(url, datos) {
  const control = new AbortController();
  // Margen amplio: algunos servidores gratuitos tardan en «despertar»
  const limite = setTimeout(() => control.abort(), 30000);
  try {
    if (CAPTURA.tipo === 'google-script') {
      // text/plain evita la verificación CORS previa; Apps Script lee e.postData.contents
      await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(datos), signal: control.signal });
      return;
    }
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(datos),
      signal: control.signal,
    });
    // 4xx (salvo 408/429) = datos rechazados: reintentar no sirve
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { definitivo: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 });
  } finally {
    clearTimeout(limite);
  }
}

/** Envía las respuestas según CAPTURA en src/config.js. */
export async function enviarRespuestas(datos) {
  datos.id ??= idUnico();
  const url = destino();
  const total = guardarCopia(datos);
  if (!url) {
    console.info(`[Respuestas] Guardado en este celular (${total} en total).`, datos);
    await esperar(600);
    return;
  }
  try {
    await enviarUna(url, datos);
    quitarPendiente(datos.id);
    enviarPendientes();
  } catch (err) {
    if (!err.definitivo) guardarPendiente(datos);
    throw err;
  }
}

function guardarPendiente(datos) {
  const lista = leer(PENDIENTES).filter((d) => d.id !== datos.id);
  lista.push(datos);
  escribir(PENDIENTES, lista);
}

function quitarPendiente(id) {
  escribir(PENDIENTES, leer(PENDIENTES).filter((d) => d.id !== id));
}

let enviando = false;
/** Reintenta las respuestas que no se pudieron enviar antes. */
export async function enviarPendientes() {
  const url = destino();
  if (!url || enviando) return;
  enviando = true;
  try {
    for (const datos of leer(PENDIENTES)) {
      try {
        await enviarUna(url, datos);
        quitarPendiente(datos.id);
      } catch (err) {
        if (err.definitivo) quitarPendiente(datos.id);
        else break; // sin conexión: se intenta más tarde
      }
    }
  } finally {
    enviando = false;
  }
}

/** Despierta la API (si está en un servidor que se duerme) mientras el visitante ve los robots. */
export function despertarServidor() {
  const url = destino();
  if (!url || CAPTURA.tipo !== 'postgres') return;
  fetch(url.replace(/respuestas\/?$/, 'salud'), { cache: 'no-store' }).catch(() => {});
}
