/**
 * API del Espacio de Experiencias: recibe las respuestas por voz y las guarda en PostgreSQL.
 *
 *   POST /api/respuestas   guarda una respuesta (JSON)
 *   GET  /api/salud        comprueba que la API y la base de datos respondan
 *
 * Configuración por variables de entorno: ver .env.example
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = Number(process.env.PORT || 3000);
const ORIGENES = (process.env.ORIGENES_PERMITIDOS || 'https://diegowhite99.github.io,https://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
const LIMITE_POR_IP = Number(process.env.LIMITE_POR_IP || 300);
const VENTANA_MS = 5 * 60 * 1000;
const CONFIAR_PROXY = process.env.CONFIAR_PROXY === '1';
const MAX_CUERPO = 16 * 1024;

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL (ver api/.env.example).');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'no-verificar' ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 30000,
});
pool.on('error', (err) => console.error('[postgres]', err.message));

// ---------- Validación ----------
const COMPRARIA = new Set(['Sí', 'No', 'Depende', '']);
const ORIGEN = new Set(['voz', 'texto']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : null);

/** Devuelve { fila } lista para guardar, o { error }. */
function validar(d) {
  if (!d || typeof d !== 'object') return { error: 'Cuerpo inválido' };
  const robot = texto(d.robot, 120);
  if (!robot) return { error: 'Falta el robot' };
  if (!Array.isArray(d.respuestas) || d.respuestas.length < 1 || d.respuestas.length > 3) return { error: 'Se esperan hasta 3 respuestas' };
  const respuestas = [0, 1, 2].map((i) => texto(d.respuestas[i], 1500) ?? '');
  const preguntas = [0, 1, 2].map((i) => (Array.isArray(d.preguntas) ? texto(d.preguntas[i], 300) : null));
  const compraria = typeof d.compraria === 'string' && COMPRARIA.has(d.compraria) ? d.compraria : '';
  const origen = ORIGEN.has(d.origen) ? d.origen : 'voz';
  const idCliente = typeof d.id === 'string' && UUID.test(d.id) ? d.id : null;
  // Hora del celular: solo si es razonable (no más de 1 día en el futuro ni 30 en el pasado)
  let respondidoEn = null;
  const fecha = typeof d.fecha === 'string' ? new Date(d.fecha) : null;
  if (fecha && !Number.isNaN(fecha.getTime()) && fecha < Date.now() + 864e5 && fecha > Date.now() - 30 * 864e5) respondidoEn = fecha;
  return { fila: { idCliente, respondidoEn, robot, preguntas, respuestas, compraria, origen } };
}

async function guardar(f) {
  const { rows } = await pool.query(
    `INSERT INTO respuestas (id_cliente, respondido_en, robot, pregunta_1, respuesta_1, pregunta_2, respuesta_2, pregunta_3, respuesta_3, compraria, origen)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (id_cliente) DO NOTHING
     RETURNING id`,
    [f.idCliente, f.respondidoEn, f.robot, f.preguntas[0], f.respuestas[0], f.preguntas[1], f.respuestas[1], f.preguntas[2], f.respuestas[2], f.compraria, f.origen],
  );
  return { id: rows[0]?.id ?? null, repetida: rows.length === 0 };
}

// ---------- Límite de envíos por IP ----------
const visitas = new Map();
function permitido(ip) {
  const ahora = Date.now();
  const v = visitas.get(ip);
  if (!v || ahora - v.inicio > VENTANA_MS) {
    visitas.set(ip, { inicio: ahora, cuenta: 1 });
    return true;
  }
  v.cuenta++;
  return v.cuenta <= LIMITE_POR_IP;
}
setInterval(() => {
  const ahora = Date.now();
  for (const [ip, v] of visitas) if (ahora - v.inicio > VENTANA_MS) visitas.delete(ip);
}, VENTANA_MS).unref();

const ipDe = (req) => (CONFIAR_PROXY && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress || '?';

// ---------- HTTP ----------
function cors(req, res) {
  const origen = req.headers.origin;
  if (origen && ORIGENES.includes(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

function responder(res, estado, cuerpo) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(cuerpo));
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    const demasiado = () => Object.assign(new Error('Cuerpo demasiado grande'), { estado: 413 });
    if (Number(req.headers['content-length']) > MAX_CUERPO) return reject(demasiado());
    let tam = 0;
    const partes = [];
    req.on('data', (c) => {
      tam += c.length;
      if (tam > MAX_CUERPO) {
        req.removeAllListeners('data');
        req.resume(); // descarta el resto sin guardarlo
        return reject(demasiado());
      }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

const servidor = http.createServer(async (req, res) => {
  const ruta = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '');
  cors(req, res);
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    if (ruta === '/api/salud' && req.method === 'GET') {
      await pool.query('SELECT 1');
      return responder(res, 200, { ok: true });
    }

    if (ruta === '/api/respuestas' && req.method === 'POST') {
      if (!permitido(ipDe(req))) return responder(res, 429, { ok: false, error: 'Demasiados envíos, intenta en unos minutos' });
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return responder(res, 415, { ok: false, error: 'Se espera JSON' });
      let datos;
      try {
        datos = JSON.parse(await leerCuerpo(req));
      } catch (err) {
        if (err.estado === 413) res.setHeader('Connection', 'close');
        return responder(res, err.estado || 400, { ok: false, error: err.estado ? err.message : 'JSON inválido' });
      }
      const { fila, error } = validar(datos);
      if (error) return responder(res, 400, { ok: false, error });
      const { id, repetida } = await guardar(fila);
      return responder(res, repetida ? 200 : 201, { ok: true, id, repetida });
    }

    return responder(res, 404, { ok: false, error: 'No encontrado' });
  } catch (err) {
    console.error('[api]', err);
    return responder(res, 500, { ok: false, error: 'Error del servidor' });
  }
});

// Crea la tabla si no existe y arranca
try {
  await pool.query(fs.readFileSync(path.join(DIR, 'esquema.sql'), 'utf8'));
} catch (err) {
  console.error(`No se pudo preparar la base de datos: ${err.message}`);
  process.exit(1);
}
servidor.listen(PUERTO, () => console.log(`API lista en http://localhost:${PUERTO} · orígenes permitidos: ${ORIGENES.join(', ')}`));

const cerrar = () => servidor.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);
