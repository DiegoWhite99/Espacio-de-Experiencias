/** Ayudas para interpretar respuestas habladas. */

export const normalizar = (t) =>
  (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:"«»()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const AFIRMATIVO = /\b(si|sip|claro|dale|ok|okay|vale|de acuerdo|por supuesto|obvio|seguro|definitivamente|lo compraria|me encantaria|me gustaria|tal vez si|depende)\b/;
const NEGATIVO = /\b(no|nop|nel|para nada|nunca|jamas|tampoco|no lo compraria|mejor no)\b/;

/** Clasifica una respuesta como 'Sí', 'No' o 'Depende'. */
export function clasificarSiNo(texto) {
  const t = normalizar(texto);
  if (!t) return '';
  if (/\b(depende|tal vez|quiza|quizas|a lo mejor|puede ser|no se)\b/.test(t)) return 'Depende';
  if (/^(no|nop|nel)\b/.test(t) || /\bno (lo |la )?compraria\b/.test(t)) return 'No';
  if (AFIRMATIVO.test(t)) return 'Sí';
  if (NEGATIVO.test(t)) return 'No';
  return 'Depende';
}

/** Deja la primera letra en mayúscula. */
export const capitalizar = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
