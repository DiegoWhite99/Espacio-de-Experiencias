import { SITE } from '../config.js';

/* ==========================================================
 *  1) DIVER HABLA — síntesis de voz del navegador
 * ========================================================== */

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
let voz = null;
let silenciado = localStorage.getItem('diver-silenciado') === '1';
let turno = 0;
const oyentes = new Set();

const normalizar = (lang) => (lang || '').toLowerCase().replace('_', '-');

function elegirVoz() {
  if (!synth) return;
  const voces = synth.getVoices();
  if (!voces.length) return;
  const deseado = normalizar(SITE.voz.idioma);
  const espanol = voces.filter((v) => normalizar(v.lang).startsWith('es'));
  const latam = (v) => /es-(co|us|mx|419|ar|cl|pe|ve)/.test(normalizar(v.lang));
  const natural = (v) => /google|natural|neural|online|premium|enhanced|sabina|paulina|helena|dalia|salome/i.test(v.name);
  voz =
    espanol.find((v) => normalizar(v.lang) === deseado && natural(v)) ||
    espanol.find((v) => normalizar(v.lang) === deseado) ||
    espanol.find((v) => latam(v) && natural(v)) ||
    espanol.find(latam) ||
    espanol.find(natural) ||
    espanol[0] ||
    null;
}
if (synth) {
  elegirVoz();
  synth.addEventListener?.('voiceschanged', elegirVoz);
}

function notificar(hablando) {
  for (const fn of oyentes) fn(hablando);
}

export const vozDisponible = () => !!synth;
export const estaSilenciado = () => silenciado;
export const alCambiarHabla = (fn) => oyentes.add(fn);

export function setSilenciado(valor) {
  silenciado = valor;
  localStorage.setItem('diver-silenciado', valor ? '1' : '0');
  if (valor) detener();
}

/** Desbloquea el audio en iOS/Android: debe llamarse dentro de un toque del usuario. */
export function desbloquear() {
  if (!synth) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  synth.speak(u);
}

export function detener() {
  turno++;
  synth?.cancel();
  notificar(false);
}

/**
 * Diver dice un texto. Devuelve una promesa que se resuelve al terminar
 * (o de inmediato si está silenciado o el navegador no tiene voz).
 */
export function hablar(texto) {
  detener();
  if (!synth || silenciado || !texto) return Promise.resolve();
  const miTurno = turno;
  // Frases cortas: evita que Chrome corte las locuciones largas
  const partes = texto
    .replace(/([.!?…:;])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  return new Promise((resolve) => {
    let terminado = false;
    const fin = () => {
      if (terminado) return;
      terminado = true;
      clearTimeout(seguro);
      if (miTurno === turno) notificar(false);
      resolve();
    };
    // Algunos Android no disparan 'end': tiempo máximo estimado
    const seguro = setTimeout(fin, 2500 + texto.length * 95);

    partes.forEach((parte, i) => {
      const u = new SpeechSynthesisUtterance(parte);
      u.lang = voz?.lang || SITE.voz.idioma;
      if (voz) u.voice = voz;
      u.pitch = SITE.voz.tono;
      u.rate = SITE.voz.velocidad;
      u.onstart = () => miTurno === turno && notificar(true);
      if (i === partes.length - 1) {
        u.onend = fin;
        u.onerror = fin;
      }
      synth.speak(u);
    });
  });
}

/* ==========================================================
 *  2) EL VISITANTE HABLA — reconocimiento de voz
 *  Requiere HTTPS (GitHub Pages lo tiene). En Android usa el
 *  reconocimiento de Google; en iPhone, el de Safari.
 * ========================================================== */

const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;
const esAndroid = /android/i.test(navigator.userAgent);
let escuchaActual = null;

export function estadoEscucha() {
  if (!Reconocimiento) return 'no-soportado';
  if (!window.isSecureContext) return 'requiere-https';
  return 'disponible';
}

/**
 * Escucha una respuesta del visitante.
 * @param {{ largo?: boolean, alParcial?: (texto: string) => void }} opciones
 *   largo: respuestas extensas (opinión): espera pausas más largas.
 * @returns {Promise<{ texto?: string, error?: string }>}
 */
export function escuchar({ largo = false, alParcial } = {}) {
  return new Promise((resolve) => {
    const estado = estadoEscucha();
    if (estado !== 'disponible') return resolve({ error: estado });
    detener(); // Diver no habla mientras escucha

    const rec = new Reconocimiento();
    rec.lang = SITE.voz.idioma;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // En Android el modo continuo duplica resultados; allí cada escucha termina en la primera pausa
    rec.continuous = largo && !esAndroid;

    let finales = '';
    let provisional = '';
    let error = null;
    let terminado = false;
    let silencio = null;
    const limite = setTimeout(() => rec.stop(), largo ? 45000 : 15000);
    const reiniciarSilencio = () => {
      clearTimeout(silencio);
      if (rec.continuous) silencio = setTimeout(() => rec.stop(), 2800);
    };

    rec.onresult = (e) => {
      finales = '';
      provisional = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finales += r[0].transcript + ' ';
        else provisional += r[0].transcript;
      }
      alParcial?.((finales + provisional).replace(/\s+/g, ' ').trim());
      reiniciarSilencio();
    };
    rec.onerror = (e) => (error = e.error || 'desconocido');
    rec.onend = () => {
      if (terminado) return;
      terminado = true;
      clearTimeout(limite);
      clearTimeout(silencio);
      escuchaActual = null;
      const texto = (finales || provisional).replace(/\s+/g, ' ').trim();
      resolve(texto ? { texto } : { error: error || 'no-speech' });
    };

    escuchaActual = rec;
    try {
      rec.start();
    } catch {
      terminado = true;
      clearTimeout(limite);
      escuchaActual = null;
      resolve({ error: 'inicio' });
    }
  });
}

/** Termina la escucha actual y entrega lo que se alcanzó a oír. */
export function terminarEscucha() {
  escuchaActual?.stop();
}

/** Cancela la escucha actual sin resultado. */
export function cancelarEscucha() {
  escuchaActual?.abort();
}
