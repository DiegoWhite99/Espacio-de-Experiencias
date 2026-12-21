# Espacio de Experiencias · Divergency IA

Laboratorio 3D interactivo donde **Diver**, el agente de Divergency IA, recibe a los visitantes y les presenta los robots del laboratorio en vitrinas. La gente escanea un código QR, entra desde el celular y puede dejar su opinión **escribiendo o hablando**.

**Sitio:** https://diegowhite99.github.io/Espacio-de-Experiencias/
**Afiche con QR para imprimir:** https://diegowhite99.github.io/Espacio-de-Experiencias/qr.html

## Qué incluye

- **Diver en 3D**, modelado a partir de su imagen oficial (`src/img/diver.jpeg`): saluda, parpadea, habla (mueve la boca), camina entre vitrinas y señala cada robot mientras lo presenta.
- **Presentación con voz**: «¡Hola! Soy Diver, el agente de Divergency IA. ¡En el laboratorio hacemos que las cosas tomen vida!». Usa la voz del navegador, sin servicios pagos.
- **Vitrinas 3D** con la información de cada proyecto.
- **Caja de participación** con dictado por voz (micrófono) o texto, y autorización de datos (Ley 1581 de 2012).
- **Pensado para celular**: vertical y horizontal, pantallas pequeñas, áreas seguras del iPhone, y calidad gráfica que se ajusta sola en equipos lentos.
- **Página de QR** (`qr.html`) para descargar el código o imprimir un afiche.

## Editar el contenido

Todo está en **`src/config.js`**:

| Qué | Dónde |
| --- | --- |
| Lo que dice Diver al entrar | `SITE.saludo` |
| Nombre, descripción, etiquetas y color de cada robot | `PROYECTOS` |
| Imagen o modelo 3D de cada robot | `imagen` / `modelo` (archivos en `public/assets/robots/`) |
| A dónde llegan los mensajes del formulario | `FORMULARIO` (ver abajo) |

Puedes agregar más proyectos al arreglo `PROYECTOS`: las vitrinas se acomodan solas en arco.

## Recibir los mensajes del formulario

Por defecto el formulario está en **modo demo** (`tipo: 'local'`): los mensajes quedan solo en el celular del visitante. Para recibirlos en una hoja de Google, sigue [integraciones/google-sheets/README.md](integraciones/google-sheets/README.md) (unos 5 minutos, gratis).

## Trabajar en el computador

```bash
npm install
npm run dev
```

El servidor de desarrollo usa **HTTPS** y queda disponible en la red local (por ejemplo `https://192.168.x.x:5173`). Eso es necesario porque **el dictado por voz en Android (Chrome) solo funciona con HTTPS**. El certificado es autofirmado: en el celular toca *Configuración avanzada → Continuar*. Si no necesitas HTTPS: `SIN_HTTPS=1 npm run dev`.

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
src/config.js              ← Textos, proyectos y formulario
src/main.js                Flujo de la experiencia (saludo, recorrido, panel)
src/scene/Diver.js         Diver en 3D
src/scene/Vitrina.js       Vitrina (pedestal, vidrio, luz, etiqueta, contenido)
src/scene/RobotEjemplo.js  Robots de ejemplo mientras llegan las imágenes reales
src/scene/Entorno.js       Laboratorio (piso, paredes, luces, partículas)
src/scene/Experiencia.js   Cámara, recorrido y toques
src/ui/voz.js              Voz de Diver y dictado por voz
src/ui/formulario.js       Caja de participación y envío
public/img/                Imágenes de Diver optimizadas para web
public/assets/robots/      Imágenes o modelos de los robots
integraciones/             Google Sheets (Apps Script)
```

Hecho con [Three.js](https://threejs.org) y [Vite](https://vite.dev).
