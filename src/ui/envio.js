import { CAPTURA } from '../config.js';
import { esperar } from './dom.js';

/** Envía las respuestas según CAPTURA en src/config.js. */
export async function enviarRespuestas(datos) {
  const { tipo, endpoint } = CAPTURA;

  if (tipo === 'local' || !endpoint) {
    const clave = 'divergency-respuestas';
    const guardadas = JSON.parse(localStorage.getItem(clave) || '[]');
    guardadas.push(datos);
    localStorage.setItem(clave, JSON.stringify(guardadas));
    console.info(`[Respuestas] Modo demo: guardado solo en este navegador (${guardadas.length} en total).`, datos);
    await esperar(600);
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

export const modoDemo = () => CAPTURA.tipo === 'local' || !CAPTURA.endpoint;
