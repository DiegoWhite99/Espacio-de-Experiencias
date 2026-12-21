# Guardar las participaciones en Google Sheets

Mientras `FORMULARIO.tipo` sea `'local'` en `src/config.js`, los mensajes **solo se guardan en el celular de cada visitante** (modo demo). Para recibirlos de verdad:

1. Crea una hoja de cálculo nueva en Google Sheets (por ejemplo, «Participaciones Espacio de Experiencias»).
2. En la hoja: **Extensiones → Apps Script**.
3. Borra el contenido de `Code.gs` y pega el de [`Code.gs`](./Code.gs). Guarda.
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Autoriza los permisos y copia la **URL de la aplicación web** (termina en `/exec`).
6. En `src/config.js`:

   ```js
   export const FORMULARIO = {
     tipo: 'google-script',
     endpoint: 'https://script.google.com/macros/s/XXXXXXXX/exec',
     // ...
   };
   ```

7. Sube el cambio a GitHub (`git push`). En 1–2 minutos el sitio se actualiza.

Las respuestas llegan a la pestaña **Participaciones** con fecha, nombre, correo, proyecto, mensaje, si fue por voz o texto, y la autorización de datos.

> Si cambias el código del script, crea una **nueva versión** de la implementación (Implementar → Gestionar implementaciones → editar → Nueva versión); la URL sigue siendo la misma.
