import { SITE } from '../config.js';
import { idFrase } from '../guion.js';

/* ==========================================================
 *  1) DIVER HABLA
 *  a) Audio pregrabado con voz masculina de calidad (public/audio/voz/),
 *     generado con «npm run voz». Suena igual en todos los celulares.
 *  b) Si una frase no tiene audio: voz del navegador, eligiendo la voz
 *     masculina más natural disponible (tono normal, sin distorsión).
 * ========================================================== */

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
let silenciado = localStorage.getItem('diver-silenciado') === '1';
let turno = 0;
const oyentes = new Set();
const notificar = (hablando) => oyentes.forEach((fn) => fn(hablando));

export const vozDisponible = () => !!synth || !!manifiesto;
export const estaSilenciado = () => silenciado;
export const alCambiarHabla = (fn) => oyentes.add(fn);

export function setSilenciado(valor) {
  silenciado = valor;
  localStorage.setItem('diver-silenciado', valor ? '1' : '0');
  if (valor) detener();
}

// ---------- a) Audio pregrabado ----------
const RUTA_AUDIO = 'audio/voz/';
let manifiesto = null; // Set con los id de frases que tienen audio
let ctx = null;
let analizador = null;
let muestras = null;
let fuenteActual = null;
const buffers = new Map();

export async function cargarVoces() {
  try {
    const r = await fetch(`${RUTA_AUDIO}manifest.json`, { cache: 'no-cache' });
    if (r.ok) manifiesto = new Set((await r.json()).frases);
  } catch {
    manifiesto = null;
  }
}

function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    analizador = ctx.createAnalyser();
    analizador.fftSize = 512;
    analizador.connect(ctx.destination);
    muestras = new Uint8Array(analizador.fftSize);
  }
  return ctx;
}

function buffer(id) {
  if (!buffers.has(id)) {
    const p = fetch(`${RUTA_AUDIO}${id}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(`audio ${r.status}`);
        return r.arrayBuffer();
      })
      .then((datos) => new Promise((ok, mal) => contexto().decodeAudioData(datos, ok, mal)));
    p.catch(() => buffers.delete(id));
    buffers.set(id, p);
  }
  return buffers.get(id);
}

/** Descarga por adelantado los audios de unas frases. */
export function precargar(textos) {
  if (!manifiesto || !contexto()) return;
  for (const t of textos) {
    const id = idFrase(t);
    if (manifiesto.has(id)) buffer(id).catch(() => {});
  }
}

/** Desbloquea el audio: debe llamarse dentro de un toque del usuario (iPhone/Android). */
export function desbloquear() {
  const c = contexto();
  if (c) {
    c.resume?.();
    const vacio = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = vacio;
    s.connect(c.destination);
    s.start(0);
  }
  if (synth) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    synth.speak(u);
  }
}

async function reproducir(id, miTurno) {
  const b = await buffer(id);
  if (miTurno !== turno) return;
  const c = contexto();
  if (c.state === 'suspended') await c.resume();
  await new Promise((resolve) => {
    const fuente = c.createBufferSource();
    fuente.buffer = b;
    fuente.connect(analizador);
    fuenteActual = fuente;
    notificar(true);
    fuente.onended = () => {
      if (fuenteActual === fuente) {
        fuenteActual = null;
        notificar(false);
      }
      resolve();
    };
    fuente.start();
  });
}

/** Nivel de la voz (0–1) para mover la boca de Diver al ritmo del audio. */
let hablandoSintesis = false;
export function nivelVoz() {
  if (fuenteActual && analizador) {
    analizador.getByteTimeDomainData(muestras);
    let suma = 0;
    for (let i = 0; i < muestras.length; i++) {
      const v = (muestras[i] - 128) / 128;
      suma += v * v;
    }
    return Math.min(1, Math.sqrt(suma / muestras.length) * 5);
  }
  if (hablandoSintesis) {
    const t = performance.now() / 1000;
    return 0.25 + Math.abs(Math.sin(t * 13) * 0.45 + Math.sin(t * 21) * 0.3);
  }
  return 0;
}

// ---------- b) Voz del navegador (respaldo) ----------
let vozNavegador = null;
const normalizarIdioma = (lang) => (lang || '').toLowerCase().replace('_', '-');
const MASCULINA = /\b(jorge|diego|carlos|juan|pablo|enrique|ra[uú]l|gonzalo|[aá]lvaro|andr[eé]s|tom[aá]s|lorenzo|federico|gerardo|emilio|miguel|antonio|alonso|santiago|mateo|daniel|david|hombre|male|masculin)/i;
const FEMENINA = /\b(paulina|m[oó]nica|helena|elena|laura|sabina|dalia|salom[eé]|camila|paloma|marisol|ximena|lupe|esperanza|sof[ií]a|luc[ií]a|isabela|female|mujer)/i;

function elegirVozNavegador() {
  if (!synth) return;
  const voces = synth.getVoices().filter((v) => normalizarIdioma(v.lang).startsWith('es'));
  if (!voces.length) return;
  const deseado = normalizarIdioma(SITE.voz.idioma);
  const quiereHombre = SITE.voz.genero !== 'femenino';
  const puntaje = (v) => {
    const lang = normalizarIdioma(v.lang);
    let p = 0;
    if (lang === deseado) p += 3;
    if (/es-(co|us|mx|419|ar|cl|pe|ve)/.test(lang)) p += 2;
    if (/natural|neural|online|premium|enhanced|mejorad/i.test(v.name)) p += 5;
    if (MASCULINA.test(v.name)) p += quiereHombre ? 8 : -6;
    if (FEMENINA.test(v.name)) p += quiereHombre ? -6 : 8;
    return p;
  };
  vozNavegador = voces.sort((a, b) => puntaje(b) - puntaje(a))[0];
}
if (synth) {
  elegirVozNavegador();
  synth.addEventListener?.('voiceschanged', elegirVozNavegador);
}

function sintetizar(texto, miTurno) {
  if (!synth) return Promise.resolve();
  const partes = texto
    .replace(/([.!?…:;])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  return new Promise((resolve) => {
    let terminado = false;
    let arranco = false;
    const fin = () => {
      if (terminado) return;
      terminado = true;
      clearTimeout(seguro);
      clearTimeout(sinArranque);
      if (miTurno === turno) {
        hablandoSintesis = false;
        notificar(false);
      }
      resolve();
    };
    // Algunos Android no disparan 'end': tiempo máximo estimado
    const seguro = setTimeout(fin, 2500 + texto.length * 95);
    // Si la voz del celular no arranca en 2 s, no se espera: se sigue sin voz
    const sinArranque = setTimeout(() => {
      if (arranco) return;
      synth.cancel();
      fin();
    }, 2000);
    partes.forEach((parte, i) => {
      const u = new SpeechSynthesisUtterance(parte);
      u.lang = vozNavegador?.lang || SITE.voz.idioma;
      if (vozNavegador) u.voice = vozNavegador;
      u.pitch = SITE.voz.tono;
      u.rate = SITE.voz.velocidad;
      u.onstart = () => {
        arranco = true;
        if (miTurno !== turno) return;
        hablandoSintesis = true;
        notificar(true);
      };
      if (i === partes.length - 1) {
        u.onend = fin;
        u.onerror = fin;
      }
      synth.speak(u);
    });
  });
}

// ---------- API ----------
export function detener() {
  turno++;
  synth?.cancel();
  hablandoSintesis = false;
  if (fuenteActual) {
    const f = fuenteActual;
    fuenteActual = null;
    try {
      f.stop();
    } catch { /* ya terminó */ }
  }
  notificar(false);
}

/** Diver dice un texto. La promesa se resuelve al terminar (o de inmediato si está silenciado). */
export function hablar(texto) {
  detener();
  if (silenciado || !texto) return Promise.resolve();
  const miTurno = turno;
  const id = idFrase(texto);
  if (manifiesto?.has(id) && contexto()) {
    return reproducir(id, miTurno).catch(() => (miTurno === turno ? sintetizar(texto, miTurno) : undefined));
  }
  return sintetizar(texto, miTurno);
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
