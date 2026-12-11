/**
 * ACVI Pasos — Google Apps Script para vincular Google Sheets con la web app.
 *
 * Cómo instalar:
 * 1. Abrí tu Google Sheet "ACVI Pasos - Base de Datos de Locales y Canjes".
 * 2. Andá a Extensiones > Apps Script.
 * 3. Pegá este código reemplazando todo el contenido y guardá.
 * 4. Hacé clic en "Implementar" > "Nueva implementación" > "Aplicación web".
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 * 5. Copiá la URL terminada en /exec y pegala en config.js (APPS_SCRIPT_URL).
 */

const SHEET_LOCALES = "Locales";
const SHEET_CANJES = "Canjes";

/**
 * Crea un menú personalizado dentro de Google Sheets para tareas de administración.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("ACVI Pasos")
    .addItem("Geocodificar direcciones vacías (Rosario)", "geocodificarLocales")
    .addItem("Validar datos de locales", "validarLocales")
    .addToUi();
}

/**
 * Endpoint GET: devuelve en JSON todos los locales con activo === "SI".
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_LOCALES);
    if (!sheet) {
      return jsonResponse({ ok: false, error: "No existe la pestaña Locales" });
    }

    const values = sheet.getDataRange().getValues();
    if (values.length < 2) {
      return jsonResponse({ ok: true, locales: [] });
    }

    const headers = values[0].map((h) => String(h).trim().toLowerCase());
    const locales = [];

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (!row[0] && !row[2]) continue;

      const item = {};
      headers.forEach((key, idx) => {
        item[key] = row[idx];
      });

      const activo = String(item.activo || "").trim().toUpperCase();
      if (activo === "SI" || activo === "SÍ" || activo === "TRUE") {
        item.lat = parseFloat(item.lat);
        item.lng = parseFloat(item.lng);
        item.pasos_requeridos = parseInt(item.pasos_requeridos, 10) || 0;
        locales.push(item);
      }
    }

    return jsonResponse({
      ok: true,
      updatedAt: new Date().toISOString(),
      total: locales.length,
      locales,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

/**
 * Endpoint POST: registra un nuevo canje en la pestaña 'Canjes'.
 */
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_CANJES);
    if (!sheet) {
      return jsonResponse({ ok: false, error: "No existe la pestaña Canjes" });
    }

    const ahora = Utilities.formatDate(new Date(), "America/Argentina/Buenos_Aires", "yyyy-MM-dd HH:mm:ss");
    sheet.appendRow([
      ahora,
      data.codigo_canje || "ACVI-WEB",
      data.local_id || "",
      data.local_nombre || "",
      data.premio || "",
      Number(data.pasos_canjeados) || 0,
      data.usuario_alias || "Prototipo Web",
      "Emitido (Web)",
    ]);

    return jsonResponse({ ok: true, registrado: ahora });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

/**
 * Completa automáticamente lat y lng usando la dirección si están vacías.
 */
function geocodificarLocales() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_LOCALES);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map((h) => String(h).trim().toLowerCase());

  const idxDir = headers.indexOf("direccion");
  const idxLat = headers.indexOf("lat");
  const idxLng = headers.indexOf("lng");

  if (idxDir === -1 || idxLat === -1 || idxLng === -1) {
    SpreadsheetApp.getUi().alert("Faltan las columnas direccion, lat o lng.");
    return;
  }

  let actualizados = 0;
  for (let i = 1; i < values.length; i++) {
    const dir = String(values[i][idxDir] || "").trim();
    const lat = values[i][idxLat];
    const lng = values[i][idxLng];

    if (dir && (!lat || !lng)) {
      const query = dir.toLowerCase().includes("rosario") ? dir : `${dir}, Rosario, Santa Fe, Argentina`;
      const res = Maps.newGeocoder().geocode(query);
      if (res.status === "OK" && res.results.length > 0) {
        const loc = res.results[0].geometry.location;
        sheet.getRange(i + 1, idxLat + 1).setValue(loc.lat);
        sheet.getRange(i + 1, idxLng + 1).setValue(loc.lng);
        actualizados++;
      }
      Utilities.sleep(250);
    }
  }

  SpreadsheetApp.getUi().alert(`Geocodificación finalizada. Filas actualizadas: ${actualizados}`);
}

/**
 * Verifica coordenadas faltantes o pasos inválidos en la pestaña Locales.
 */
function validarLocales() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_LOCALES);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map((h) => String(h).trim().toLowerCase());

  const idxNombre = headers.indexOf("nombre");
  const idxLat = headers.indexOf("lat");
  const idxLng = headers.indexOf("lng");
  const idxPasos = headers.indexOf("pasos_requeridos");

  const errores = [];
  for (let i = 1; i < values.length; i++) {
    const nombre = values[i][idxNombre] || `Fila ${i + 1}`;
    const lat = Number(values[i][idxLat]);
    const lng = Number(values[i][idxLng]);
    const pasos = Number(values[i][idxPasos]);

    if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
      errores.push(`• ${nombre}: faltan coordenadas válidas (lat/lng).`);
    }
    if (!pasos || pasos <= 0) {
      errores.push(`• ${nombre}: pasos_requeridos debe ser mayor a 0.`);
    }
  }

  SpreadsheetApp.getUi().alert(
    errores.length === 0
      ? "✅ Todos los locales tienen coordenadas y pasos válidos."
      : `Se encontraron detalles por revisar:\n\n${errores.join("\n")}`
  );
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
