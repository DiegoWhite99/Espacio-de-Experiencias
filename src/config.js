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
 * Cómo se muestra cada robot en 3D (se usa la primera opción que exista):
 *   - modelo: 'assets/robots/robot.glb'  → modelo 3D real (GLB), en public/assets/robots/
 *   - figura: 'develery' | 'bang'        → modelo hecho a mano en src/scene/RobotsLab.js
 *   - imagen: 'assets/robots/robot.png'  → foto sin fondo de pie sobre la plataforma
 *   - (ninguna)                          → robot 3D de ejemplo
 * foto: foto real que se abre con el botón «Ver foto» (en public/img/robots/).
 * modos: funciones o agentes del robot (opcional), se muestran como tarjetas.
 */
export const PROYECTOS = [
  {
    id: 'develery',
    nombre: 'Divelery',
    subtitulo: 'Robot de entregas con rutas autónomas',
    descripcion:
      'Divelery es un robot que lleva alimentos y bebidas a donde se necesitan. Tiene un sistema de rutas autónomas: traza su camino y navega solo hasta su destino.',
    etiquetas: ['Entregas', 'Rutas autónomas', 'Navegación'],
    color: '#36c2ea',
    figura: 'develery',
    foto: 'img/robots/develery.webp',
    modelo: null,
    imagen: null,
    escalaModelo: 1,
  },
  {
    id: 'bang',
    nombre: 'Bang',
    subtitulo: 'Robot agéntico multiservicio',
    descripcion:
      'Bang es un robot multiagéntico: según lo que necesites, cambia de agente. Te ayuda con la estrategia de metodologías ágiles, te acompaña como asistente de psicología y en esta novena se pone en modo Navidad.',
    etiquetas: ['Multiagente', 'Inteligencia artificial'],
    modos: [
      { nombre: 'BANG', detalle: 'Estrategia de trabajo ágil: Scrum, Kanban y sprints.', color: '#3f86d8' },
      { nombre: 'Harmonía', detalle: 'Salud y psicología: bienestar y escucha activa.', color: '#23a89b' },
      { nombre: 'Santa-CUN', detalle: 'Modo Navidad: historias, villancicos y tradición.', color: '#d23a3a' },
    ],
    color: '#6b8fe6',
    figura: 'bang',
    foto: 'img/robots/bang.webp',
    modelo: null,
    imagen: null,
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
 *   'postgres'       → base de datos PostgreSQL a través de la API de la carpeta api/
 *                      endpoint: URL pública (https) de la API, p. ej.
 *                      'https://api.midominio.com/api/respuestas'
 *                      Mientras esté vacío, en el sitio publicado se usa el modo demo;
 *                      con «npm run dev» se usa la API local (npm run api).
 *   'google-script'  → Google Sheet mediante Apps Script (integraciones/google-sheets/)
 *   'local'          → modo demo: guarda solo en el navegador
 */
export const CAPTURA = {
  tipo: 'google-script',
  endpoint: 'https://script.google.com/macros/s/AKfycby_IBCGJ1kjtKL9_wVKEWmG80eJ_sRBIS4qYKIbkYdm2SZ4oRNh04H4YKGjELLpHu-04A/exec',
};
