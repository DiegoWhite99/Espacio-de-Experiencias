/**
 * ============================================================
 *  CONFIGURACIÓN DEL ESPACIO DE EXPERIENCIAS
 *  Edita este archivo para cambiar textos, proyectos y las preguntas por voz.
 *  No necesitas tocar nada más para actualizar el contenido.
 * ============================================================
 */

export const SITE = {
  laboratorio: 'Divergency IA',
  titulo: 'Espacio de Experiencias',
  agente: 'Diver',

  // Lo que dice Diver al entrar. Cada elemento es una "burbuja" de diálogo.
  saludo: [
    '¡Hola! Soy Diver, el agente de Divergency IA.',
    '¡En el laboratorio hacemos que las cosas tomen vida!',
    'Te invito a conocer los robots que hemos desarrollado. ¿Vamos?',
  ],

  // Lo que dice Diver al terminar las tres preguntas.
  agradecimiento: '¡Gracias por tus respuestas! Ya llegaron al laboratorio.',

  // Voz de Diver (síntesis de voz del navegador).
  voz: {
    idioma: 'es-CO', // si no hay voz es-CO, se usa cualquier voz en español
    tono: 1.15,
    velocidad: 1.02,
  },
};

/**
 * PROYECTOS (robots) que aparecen en las vitrinas.
 *
 * Para cada robot puedes usar UNA de estas opciones de visualización:
 *   - imagen: 'assets/robots/robot-1.png'  → imagen dentro de la vitrina
 *             (ideal: PNG con fondo transparente, ~1024px de alto)
 *   - modelo: 'assets/robots/robot-1.glb'  → modelo 3D real (formato GLB)
 * Si dejas ambas en null, se muestra un robot 3D de ejemplo.
 *
 * Coloca los archivos en la carpeta: public/assets/robots/
 */
export const PROYECTOS = [
  {
    id: 'robot-1',
    nombre: 'Robot 1',
    subtitulo: 'Nombre corto o lema del proyecto',
    descripcion:
      'Aquí va la descripción del primer robot: qué problema resuelve, cómo funciona y qué lo hace especial. Reemplaza este texto en src/config.js.',
    etiquetas: ['Robótica', 'IA', 'Prototipo'],
    color: '#36c2ea', // color de acento de la vitrina
    imagen: null,
    modelo: null,
    escalaModelo: 1, // ajusta si el modelo GLB se ve muy grande o pequeño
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
 * PREGUNTAS POR VOZ
 * Diver hace estas preguntas en voz alta, se muestran en pantalla y el
 * visitante responde hablando. Las respuestas son anónimas y quedan
 * asociadas al robot que se está viendo.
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
