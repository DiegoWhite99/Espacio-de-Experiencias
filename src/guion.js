import { SITE, PROYECTOS, PREGUNTAS } from './config.js';

/**
 * GUION DE DIVER: todo lo que dice en voz alta.
 * Las frases son fijas (sin el nombre del visitante) para que se puedan
 * pregrabar con una voz de calidad: npm run voz
 */

const conPunto = (t) => (t && !/[.!?…]$/.test(t.trim()) ? `${t.trim()}.` : (t || '').trim());

export const presentacionRobot = (p) => `Te presento a ${p.nombre}. ${conPunto(p.subtitulo)} ${p.descripcion}`.replace(/\s+/g, ' ').trim();
export const inicioPreguntas = (p) => `¡Genial! Hablemos de ${p.nombre}. Responde con tu voz cuando el micrófono se ponga rojo.`;

export const FRASES = {
  elegirRobot: '¿Sobre qué robot quieres opinar? Tócalo en la pantalla.',
  noEscuche: 'No te escuché bien. ¿Me repites?',
  queHacer: '¿Qué quieres hacer ahora? Puedes ver los robots o darme tu opinión.',
  enviando: 'Un momento, estoy guardando tus respuestas.',
  errorEnvio: 'Uy, no pude enviar tus respuestas. Revisa tu conexión e inténtalo de nuevo.',
  gracias: SITE.agradecimiento,
  toques: [
    '¡Ey, eso me hace cosquillas!',
    '¡Hola otra vez! Desliza para conocer los robots.',
    'Toca «Opinar» y respóndeme con tu voz.',
    '¡En el laboratorio hacemos que las cosas tomen vida!',
  ],
};

/** Todas las frases, para pregrabar la voz. */
export function todasLasFrases() {
  return [
    ...SITE.saludo,
    ...PROYECTOS.map(presentacionRobot),
    ...PROYECTOS.map(inicioPreguntas),
    ...PREGUNTAS,
    ...Object.values(FRASES).flat(),
  ].filter((v, i, a) => v && a.indexOf(v) === i);
}

/** Identificador estable de una frase (FNV-1a de 32 bits). Nombra su archivo de audio. */
export function idFrase(texto) {
  let h = 0x811c9dc5;
  const t = texto.normalize('NFC').trim();
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
