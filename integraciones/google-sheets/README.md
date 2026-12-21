# Guardar las respuestas en Google Sheets

Mientras `CAPTURA.tipo` sea `'local'` en `src/config.js`, las respuestas **solo se guardan en el celular de cada visitante** (modo demo). Para recibirlas de verdad:

1. Crea una hoja de cálculo nueva en Google Sheets (por ejemplo, «Respuestas Espacio de Experiencias»).
2. En la hoja: **Extensiones → Apps Script**.
3. Borra el contenido de `Code.gs` y pega el de [`Code.gs`](./Code.gs). Guarda.
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Autoriza los permisos y copia la **URL de la aplicación web** (termina en `/exec`).
6. En `src/config.js`:

   ```js
   export const CAPTURA = {
     tipo: 'google-script',
     endpoint: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   };
   ```

7. Guarda y publica: `git commit -am "Conectar Google Sheets" && git push && npm run publicar`.

Las respuestas llegan a la pestaña **Respuestas**: fecha, robot, una columna por cada pregunta (con lo que dijo el visitante), la clasificación Sí/No/Depende de «¿comprarías un robot?» y si respondió por voz o por escrito.

> Si cambias el código del script, crea una **nueva versión** de la implementación (Implementar → Gestionar implementaciones → editar → Nueva versión); la URL sigue siendo la misma.
