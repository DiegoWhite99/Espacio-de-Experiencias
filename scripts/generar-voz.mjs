#!/usr/bin/env node
/**
 * Pregraba la voz de Diver: convierte cada frase de src/guion.js en un MP3
 * (public/audio/voz/<id>.mp3) y escribe public/audio/voz/manifest.json.
 * La página reproduce esos audios; si falta alguno, usa la voz del navegador.
 *
 * Uso:  npm run voz            → genera solo las frases nuevas o cambiadas
 *       npm run voz -- --todo  → regenera todas
 *
 * Motores (variable VOZ_MOTOR, en el entorno o en un archivo .env, que nunca se sube a git):
 *   elevenlabs  (por defecto) la voz más natural. ELEVENLABS_API_KEY y ELEVENLABS_VOICE_ID
 *               (una voz masculina latina de la biblioteca de ElevenLabs).
 *   openai      OPENAI_API_KEY (voz «onyx», masculina; se cambia con OPENAI_VOZ).
 *   edge        gratis y sin clave: voz neuronal es-CO-GonzaloNeural (se cambia con EDGE_VOZ).
 *               Requiere: python3 -m pip install --user edge-tts
 * Requiere ffmpeg instalado.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { todasLasFrases, idFrase } from '../src/guion.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (fs.existsSync(path.join(raiz, '.env'))) process.loadEnvFile(path.join(raiz, '.env'));

const MOTOR = process.env.VOZ_MOTOR || 'elevenlabs';
const TODO = process.argv.includes('--todo');
const SALIDA = path.join(raiz, 'public/audio/voz');
const CACHE = path.join(raiz, '.cache/voz');
fs.mkdirSync(SALIDA, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

function ejecutar(cmd, args, entrada) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let error = '';
    p.stderr.on('data', (d) => (error += d));
    p.on('error', reject);
    p.on('close', (codigo) => (codigo === 0 ? resolve() : reject(new Error(`${cmd} terminó con código ${codigo}\n${error.slice(-800)}`))));
    p.stdin.end(entrada ?? '');
  });
}

/** WAV/MP3 → MP3 mono con volumen parejo (todas las frases suenan igual de fuerte). */
const aMp3 = (entrada, salida) =>
  ejecutar('ffmpeg', ['-y', '-loglevel', 'error', '-i', entrada, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ac', '1', '-ar', '44100', '-b:a', '64k', salida]);

// ---------- Motores ----------
const MOTORES = {
  elevenlabs: {
    descripcion: () => `ElevenLabs · ${process.env.ELEVENLABS_VOICE_ID}`,
    preparar() {
      if (!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_VOICE_ID) throw new Error('Faltan ELEVENLABS_API_KEY y/o ELEVENLABS_VOICE_ID en .env');
    },
    async generar(texto, destino) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: texto,
          model_id: process.env.ELEVENLABS_MODELO || 'eleven_multilingual_v2',
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true },
        }),
      });
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`);
      const tmp = path.join(CACHE, 'frase-el.mp3');
      fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
      await aMp3(tmp, destino);
    },
  },

  // Voz neuronal de Microsoft Edge: gratis y sin clave (pip install --user edge-tts)
  edge: {
    descripcion: () => `Edge · ${process.env.EDGE_VOZ || 'es-CO-GonzaloNeural'}`,
    async preparar() {
      await ejecutar('python3', ['-c', 'import edge_tts']).catch(() => {
        throw new Error('Falta edge-tts: python3 -m pip install --user edge-tts');
      });
    },
    async generar(texto, destino) {
      const tmp = path.join(CACHE, 'frase-edge.mp3');
      await ejecutar('python3', ['-m', 'edge_tts', '--voice', process.env.EDGE_VOZ || 'es-CO-GonzaloNeural', '--rate', process.env.EDGE_VELOCIDAD || '+0%', '--text', texto, '--write-media', tmp]);
      await aMp3(tmp, destino);
    },
  },

  openai: {
    descripcion: () => `OpenAI · ${process.env.OPENAI_VOZ || 'onyx'}`,
    preparar() {
      if (!process.env.OPENAI_API_KEY) throw new Error('Falta OPENAI_API_KEY en .env');
    },
    async generar(texto, destino) {
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODELO || 'gpt-4o-mini-tts',
          voice: process.env.OPENAI_VOZ || 'onyx',
          input: texto,
          instructions: 'Habla en español latinoamericano neutro, con acento colombiano suave. Voz masculina joven, cálida, amable y entusiasta, como un guía de museo. Ritmo natural.',
          response_format: 'mp3',
        }),
      });
      if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 300)}`);
      const tmp = path.join(CACHE, 'frase-oa.mp3');
      fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
      await aMp3(tmp, destino);
    },
  },
};

// ---------- Generación ----------
const motor = MOTORES[MOTOR];
if (!motor) {
  console.error(`VOZ_MOTOR desconocido: «${MOTOR}». Usa: ${Object.keys(MOTORES).join(', ')}`);
  process.exit(1);
}

const manifiestoRuta = path.join(SALIDA, 'manifest.json');
const anterior = fs.existsSync(manifiestoRuta) ? JSON.parse(fs.readFileSync(manifiestoRuta, 'utf8')) : {};
// Si cambia el motor o la voz, se regenera todo para que Diver suene siempre igual
const regenerar = TODO || (anterior.voz && anterior.voz !== motor.descripcion());

try {
  await motor.preparar();
} catch (err) {
  console.error(`\n✗ ${err.message}\n`);
  process.exit(1);
}

const frases = todasLasFrases();
const textos = {};
let nuevas = 0;
for (const [n, texto] of frases.entries()) {
  const id = idFrase(texto);
  textos[id] = texto;
  const destino = path.join(SALIDA, `${id}.mp3`);
  if (!regenerar && fs.existsSync(destino)) continue;
  process.stdout.write(`[${n + 1}/${frases.length}] ${texto.slice(0, 70)}${texto.length > 70 ? '…' : ''}\n`);
  try {
    await motor.generar(texto, destino);
    nuevas++;
  } catch (err) {
    console.error(`\n✗ ${err.message}\n`);
    process.exit(1);
  }
}

// Borrar audios de frases que ya no existen
let borradas = 0;
for (const archivo of fs.readdirSync(SALIDA)) {
  if (archivo.endsWith('.mp3') && !textos[archivo.replace('.mp3', '')]) {
    fs.unlinkSync(path.join(SALIDA, archivo));
    borradas++;
  }
}

fs.writeFileSync(manifiestoRuta, `${JSON.stringify({ voz: motor.descripcion(), frases: Object.keys(textos), textos }, null, 2)}\n`);
console.log(`\n✓ Voz de Diver lista (${motor.descripcion()}): ${frases.length} frases, ${nuevas} generadas, ${borradas} borradas.`);
