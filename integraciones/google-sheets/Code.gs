/**
 * Recibe las respuestas por voz del Espacio de Experiencias y las guarda en esta hoja.
 * Instrucciones: integraciones/google-sheets/README.md
 */
const NOMBRE_HOJA = 'Respuestas';

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    const datos = JSON.parse(e.postData.contents);
    const preguntas = (datos.preguntas || []).map(String);
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    let hoja = libro.getSheetByName(NOMBRE_HOJA);
    if (!hoja) {
      hoja = libro.insertSheet(NOMBRE_HOJA);
      hoja.appendRow(['Fecha', 'Robot'].concat(preguntas, ['¿Compraría? (Sí/No/Depende)', 'Origen']));
      hoja.setFrozenRows(1);
    }
    const respuestas = (datos.respuestas || []).map((r) => limpiar(r, 1500));
    hoja.appendRow(
      [new Date(), limpiar(datos.robot, 120)].concat(respuestas, [limpiar(datos.compraria, 20), limpiar(datos.origen, 20)]),
    );
    return respuesta({ ok: true });
  } catch (err) {
    return respuesta({ ok: false, error: String(err) });
  } finally {
    candado.releaseLock();
  }
}

// Recorta el texto y evita que una respuesta se interprete como fórmula de la hoja
function limpiar(valor, max) {
  const texto = String(valor == null ? '' : valor).slice(0, max);
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function respuesta(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
