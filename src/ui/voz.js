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
 *  2) EL VISITANTE HABLA — dictado por voz
 *  Requiere HTTPS (GitHub Pages lo tiene). En Android usa el
 *  reconocimiento de Google; en iPhone, el de Safari.
 * ========================================================== */

const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;

export function estadoDictado() {
  if (!Reconocimiento) return 'no-soportado';
  if (!window.isSecureContext) return 'requiere-https';
  return 'disponible';
}

/**
 * @param {{ alTexto:(texto:string, final:boolean)=>void, alEstado:(estado:string)=>void, alError:(codigo:string)=>void }} cb
 */
export function crearDictado({ alTexto, alEstado, alError }) {
  if (estadoDictado() !== 'disponible') return null;
  const esAndroid = /android/i.test(navigator.userAgent);
  let rec = null;
  let escuchando = false;
  let base = '';

  function iniciar(textoActual = '') {
    if (escuchando) return;
    detener(); // que Diver no hable mientras el visitante dicta
    base = textoActual.trim() ? textoActual.trim() + ' ' : '';
    rec = new Reconocimiento();
    rec.lang = SITE.voz.idioma;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // En Android el modo continuo duplica resultados: se usa por frases
    rec.continuous = !esAndroid;

    rec.onstart = () => {
      escuchando = true;
      alEstado('escuchando');
    };
    rec.onresult = (e) => {
      let finales = '';
      let provisional = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finales += r[0].transcript + ' ';
        else provisional += r[0].transcript;
      }
      let texto = (base + finales + provisional).replace(/\s+/g, ' ').trimStart();
      texto = texto.charAt(0).toUpperCase() + texto.slice(1);
      alTexto(texto, !provisional);
    };
    rec.onerror = (e) => alError(e.error || 'desconocido');
    rec.onend = () => {
      escuchando = false;
      alEstado('inactivo');
    };
    try {
      rec.start();
    } catch {
      alError('inicio');
    }
  }

  return {
    iniciar,
    detener: () => rec?.stop(),
    get escuchando() {
      return escuchando;
    },
  };
}
