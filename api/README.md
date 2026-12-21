# API de respuestas → PostgreSQL

Recibe las respuestas por voz del Espacio de Experiencias y las guarda en PostgreSQL. **No guarda datos personales** (ni nombre, ni correo, ni IP).

| Ruta | Qué hace |
| --- | --- |
| `POST /api/respuestas` | Guarda una respuesta (JSON). Ignora los envíos repetidos (cada respuesta trae un id único). |
| `GET /api/salud` | Responde `{"ok":true}` si la API y la base de datos están bien. |

La tabla `respuestas` y la vista `resumen_por_robot` se crean solas al arrancar ([esquema.sql](esquema.sql)).

## Probar en el computador

Necesitas un PostgreSQL (local o en la nube).

```bash
cp api/.env.example api/.env      # y escribe tu DATABASE_URL
npm run api                       # API en http://localhost:3000
npm run dev                       # la página de desarrollo envía las respuestas a esta API
```

## Publicarla (producción)

GitHub Pages solo sirve la página; la API necesita un servidor con **HTTPS** (los celulares no envían datos desde una página https a una API http). Opciones:

- **Servidor del laboratorio** con PostgreSQL: copia la carpeta `api/`, crea `api/.env` y ejecútala con `npm start` (o con Docker: `docker build -t espacio-api api && docker run --env-file api/.env -p 3000:3000 espacio-api`), detrás de Nginx o Caddy con certificado HTTPS.
- **En la nube**: PostgreSQL administrado (Neon, Supabase, Render, Railway…) y la API como servicio web desde este repositorio con carpeta raíz `api`, comando `npm start` y las variables de `.env.example` (pon `CONFIAR_PROXY=1`). Si el proveedor pide SSL con certificado propio, agrega `PGSSL=no-verificar`.

Cuando la API tenga su dirección pública, ponla en `src/config.js`:

```js
export const CAPTURA = {
  tipo: 'postgres',
  endpoint: 'https://tu-api.com/api/respuestas',
};
```

y publica la página con `npm run publicar`. Si un servicio gratuito «duerme» la API cuando no se usa, la página la despierta cuando el visitante toca «Comenzar».

## Consultas útiles

```sql
SELECT * FROM resumen_por_robot;                                   -- totales por robot
SELECT recibido_en, robot, respuesta_1, respuesta_2, respuesta_3, compraria
FROM respuestas ORDER BY recibido_en DESC LIMIT 50;                -- últimas respuestas
\copy (SELECT * FROM respuestas ORDER BY id) TO 'respuestas.csv' CSV HEADER   -- exportar (psql)
```
