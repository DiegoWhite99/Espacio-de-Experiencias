# Espacio de Experiencias · Divergency IA

Presentación interactiva donde **Diver**, el agente de Divergency IA, recibe a los visitantes y les presenta los robots del laboratorio. La gente escanea un código QR, entra desde el celular, desliza las diapositivas y **responde tres preguntas con su voz**. La presentación es plana (diapositivas); **solo Diver y los robots son 3D**.

**Sitio:** https://diegowhite99.github.io/Espacio-de-Experiencias/
**Afiche con QR para imprimir:** https://diegowhite99.github.io/Espacio-de-Experiencias/qr.html

## Qué incluye

- **Diapositivas**: bienvenida → una por cada robot → «Tu opinión». Se pasan deslizando el dedo, con las flechas o con los puntos (en computador también con el teclado).
- **Diver en 3D**, modelado a partir de su imagen oficial (`src/img/diver.jpeg`), es el presentador: saluda, parpadea, habla moviendo la boca al ritmo de su voz, viaja de un lado a otro de la pantalla y señala cada robot mientras lo presenta.
- **Robots en 3D** que giran solos y se pueden girar arrastrando con el dedo:
  - **Divelery**, robot de entregas con rutas autónomas: lleva bebidas y muestra el pulso de su sensor de navegación.
  - **Bang**, robot agéntico multiservicio: su pantalla cambia entre **BANG** (metodologías ágiles), **Harmonía** (psicología) y **Santa-CUN** (modo Navidad, con gorro).
- **Foto real** de cada robot con el botón «Ver foto».
- **Voz de Diver**: voz masculina pregrabada (ver «La voz de Diver»). Si faltan los audios, usa la voz del navegador, eligiendo una masculina cuando existe.
- **Tres preguntas por voz**, visibles en pantalla: Diver las hace en voz alta y el visitante responde hablando (reconocimiento de voz del navegador). **No se piden datos personales**: las respuestas son anónimas y van asociadas al robot. Si el navegador no tiene micrófono o reconocimiento de voz, aparece una caja para escribir.
- **Pensado para celular**: vertical y horizontal, pantallas pequeñas, áreas seguras del iPhone, y calidad gráfica que se ajusta sola en equipos lentos.
- **Página de QR** (`qr.html`) para descargar el código o imprimir un afiche.

## Editar el contenido

Todo está en **`src/config.js`**:

| Qué | Dónde |
| --- | --- |
| Lo que dice Diver al entrar | `SITE.saludo` |
| Otras frases de Diver | `src/guion.js` |
| Nombre, descripción, etiquetas y color de cada robot | `PROYECTOS` |
| Cómo se ve cada robot en 3D | `figura` (Divelery y Bang, hechos a mano en `src/scene/RobotsLab.js`), `modelo` (GLB) o `imagen` |
| Foto real («Ver foto») | `foto` (archivos en `public/img/robots/`) |
| Funciones o agentes (p. ej. los modos de Bang) | `modos` |
| Las tres preguntas | `PREGUNTAS` |
| A dónde llegan las respuestas | `CAPTURA` (ver abajo) |

Puedes agregar más robots al arreglo `PROYECTOS`: cada uno tiene su diapositiva. Si cambias algo que dice Diver, vuelve a generar su voz (`npm run voz`).

## La voz de Diver

Para que Diver suene igual en todos los celulares (muchos Android solo traen voz de mujer en el navegador), sus frases se pregraban en MP3 con una voz masculina de calidad:

1. Crea un archivo `.env` en la raíz del proyecto (nunca se sube a git) con **una** de estas opciones:
   ```bash
   # ElevenLabs (recomendado): elige una voz masculina latina en su biblioteca y copia su ID
   ELEVENLABS_API_KEY=tu_clave
   ELEVENLABS_VOICE_ID=id_de_la_voz

   # u OpenAI
   VOZ_MOTOR=openai
   OPENAI_API_KEY=tu_clave
   ```
2. Ejecuta `npm run voz` (necesita `ffmpeg`). Genera `public/audio/voz/*.mp3` y su `manifest.json`; solo vuelve a grabar las frases que cambiaron.
3. Publica como siempre.

## Recibir las respuestas (PostgreSQL)

Las respuestas se guardan en una base de datos **PostgreSQL** a través de una pequeña API (carpeta [`api/`](api/README.md)). Mientras la API no tenga dirección pública, el sitio publicado funciona en **modo demo** (las respuestas quedan solo en el celular del visitante).

Si el celular pierde la conexión al enviar, la respuesta queda guardada en él y se envía sola después, sin duplicarse.

Alternativa sin servidor: una hoja de Google, ver [integraciones/google-sheets/README.md](integraciones/google-sheets/README.md).

## Trabajar en el computador

```bash
npm install
npm run dev        # la página
npm run api        # la API de respuestas (necesita api/.env con tu PostgreSQL)
```

El servidor de desarrollo usa **HTTPS** y queda disponible en la red local (por ejemplo `https://192.168.x.x:5173`). Eso es necesario porque **el reconocimiento de voz en Android (Chrome) solo funciona con HTTPS**. El certificado es autofirmado: en el celular toca *Configuración avanzada → Continuar*. Si no necesitas HTTPS: `SIN_HTTPS=1 npm run dev`.

## Publicar

```bash
git add -A && git commit -m "Describe el cambio" && git push   # guarda el código
npm run publicar                                             # actualiza el sitio
```

`npm run publicar` compila el sitio y lo sube a la rama `gh-pages`, que es la que sirve GitHub Pages (tarda 1–2 minutos en verse). GitHub Pages ya sirve por HTTPS, así que el micrófono funciona en los celulares.

## Estructura

```
index.html                 Página principal
qr.html                    Afiche con el código QR
src/config.js              ← Textos, robots y preguntas
src/guion.js               Todo lo que dice Diver (se pregraba con npm run voz)
src/main.js                Diapositivas, navegación y Diver presentador
src/scene/Visor3D.js       Un solo lienzo 3D que dibuja cada modelo en su lugar de la página
src/scene/vistas.js        Vista de Diver y vista giratoria de cada robot
src/scene/Diver.js         Diver en 3D
src/scene/RobotsLab.js     Divelery y Bang en 3D (hechos a partir de sus fotos)
src/scene/RobotEjemplo.js  Robot de ejemplo para robots nuevos sin modelo
src/ui/voz.js              Voz de Diver (audios pregrabados o navegador) y reconocimiento de voz
src/ui/encuesta.js         Las tres preguntas por voz
src/ui/envio.js            Envío de respuestas (PostgreSQL, Google Sheets o demo) y reintentos sin conexión
api/                       API que guarda las respuestas en PostgreSQL
public/img/                Imágenes de Diver optimizadas para web
public/assets/robots/      Imágenes o modelos de los robots
public/audio/voz/          Voz pregrabada de Diver
scripts/                   Publicar el sitio y generar la voz
integraciones/             Google Sheets (Apps Script)
```

Hecho con [Three.js](https://threejs.org) y [Vite](https://vite.dev).
