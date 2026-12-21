/**
 * Recibe las participaciones del Espacio de Experiencias y las guarda en esta hoja.
 * Instrucciones: integraciones/google-sheets/README.md
 */
const NOMBRE_HOJA = 'Participaciones';
const COLUMNAS = ['Fecha', 'Nombre', 'Correo', 'Proyecto', 'Mensaje', 'Origen', 'Autoriza datos'];

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    const datos = JSON.parse(e.postData.contents);
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    let hoja = libro.getSheetByName(NOMBRE_HOJA);
    if (!hoja) {
      hoja = libro.insertSheet(NOMBRE_HOJA);
      hoja.appendRow(COLUMNAS);
      hoja.setFrozenRows(1);
    }
    hoja.appendRow([
      new Date(),
      limpiar(datos.nombre, 80),
      limpiar(datos.correo, 120),
      limpiar(datos.proyecto, 120),
      limpiar(datos.mensaje, 1500),
      limpiar(datos.origen, 20),
      datos.autoriza ? 'Sí' : 'No',
    ]);
    return respuesta({ ok: true });
  } catch (err) {
    return respuesta({ ok: false, error: String(err) });
  } finally {
    candado.releaseLock();
  }
}

// Recorta el texto y evita que un mensaje se interprete como fórmula de la hoja
function limpiar(valor, max) {
  const texto = String(valor == null ? '' : valor).slice(0, max);
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function respuesta(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
