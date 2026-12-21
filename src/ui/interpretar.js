/**
 * Interpreta lo que dice el visitante (texto del reconocimiento de voz).
 * Cada función devuelve { ok: true, valor } o { ok: false }.
 */

export const normalizar = (t) =>
  (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:"«»()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const capitalizar = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** Respuesta libre: cualquier texto con algo de contenido. */
export function extraerRespuesta(texto) {
  const t = (texto || '').trim();
  return t.length >= 2 ? { ok: true, valor: capitalizar(t) } : { ok: false };
}

/** Clasifica «¿comprarías…?» como Sí / No / Depende. */
export function clasificarSiNo(texto) {
  const t = normalizar(texto);
  if (!t) return '';
  if (/\b(depende|tal vez|quiza|quizas|a lo mejor|puede ser|no se)\b/.test(t)) return 'Depende';
  if (/^(no|nop|nel)\b/.test(t) || /\bno (lo |la )?compraria\b/.test(t)) return 'No';
  if (/\b(si|claro|obvio|seguro|definitivamente|lo compraria|me encantaria|me gustaria|por supuesto)\b/.test(t)) return 'Sí';
  if (/\b(no|nunca|jamas|para nada)\b/.test(t)) return 'No';
  return 'Depende';
}
