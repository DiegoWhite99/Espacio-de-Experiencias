/**
 * ============================================================
 *  CONFIGURACIÓN DEL ESPACIO DE EXPERIENCIAS
 *  Edita este archivo para cambiar textos, robots y preguntas.
 *  Si cambias algo que dice Diver, vuelve a generar su voz:
 *  npm run voz   (ver README → «La voz de Diver»)
 * ============================================================
 */

export const SITE = {
  laboratorio: 'Divergency IA',
  titulo: 'Espacio de Experiencias',
  agente: 'Diver',

  // Lo que dice Diver en la bienvenida. Cada elemento es una frase.
  saludo: [
    '¡Hola! Soy Diver, el agente de Divergency IA.',
    '¡En el laboratorio hacemos que las cosas tomen vida!',
    'Te voy a presentar los robots que hemos desarrollado. ¿Vamos?',
  ],

  // Lo que dice Diver al terminar las preguntas.
  agradecimiento: '¡Gracias por tus respuestas! Ya llegaron al laboratorio.',

  // Voz de respaldo (la del navegador), si no hay audios generados.
  voz: {
    idioma: 'es-CO',
    genero: 'masculino',
    tono: 1,
    velocidad: 1,
  },
};

/**
 * ROBOTS — una diapositiva por cada uno.
 *
 * Cómo se muestra cada robot en 3D:
 *   - modelo: 'assets/robots/robot-1.glb'  → modelo 3D real (formato GLB). Recomendado.
 *   - imagen: 'assets/robots/robot-1.png'  → si solo hay foto (PNG sin fondo, ideal)
 * Si ambos son null se muestra un robot 3D de ejemplo.
 * Los archivos van en: public/assets/robots/
 */
export const PROYECTOS = [
  {
    id: 'robot-1',
    nombre: 'Robot 1',
    subtitulo: 'Nombre corto o lema del proyecto',
    descripcion:
      'Aquí va la descripción del primer robot: qué problema resuelve, cómo funciona y qué lo hace especial. Reemplaza este texto en src/config.js.',
    etiquetas: ['Robótica', 'IA', 'Prototipo'],
    color: '#36c2ea',
    imagen: null,
    modelo: null,
    escalaModelo: 1,
  },
  {
    id: 'robot-2',
    nombre: 'Robot 2',
    subtitulo: 'Nombre corto o lema del proyecto',
    descripcion:
      'Aquí va la descripción del segundo robot: qué problema resuelve, cómo funciona y qué lo hace especial. Reemplaza este texto en src/config.js.',
    etiquetas: ['Robótica', 'Sensores', 'Educación'],
    color: '#6b8fe6',
    imagen: null,
    modelo: null,
    escalaModelo: 1,
  },
];

/**
 * LAS TRES PREGUNTAS (se ven en pantalla y Diver las dice en voz alta).
 * El visitante responde con su voz. No se piden datos personales.
 */
export const PREGUNTAS = [
  '¿Cómo te parece el robot?',
  '¿En qué contextos ves este robot?',
  '¿Tú comprarías un robot para tu día a día?',
];

/**
 * A DÓNDE LLEGAN LAS RESPUESTAS
 * tipo:
 *   'local'          → modo demo: guarda en el navegador (no envía a ningún lado)
 *   'google-script'  → envía a una Google Sheet mediante Apps Script
 *                      (ver integraciones/google-sheets/README.md)
 *   'json'           → POST JSON a cualquier endpoint (API propia, etc.)
 */
export const CAPTURA = {
  tipo: 'local',
  endpoint: '',
};
