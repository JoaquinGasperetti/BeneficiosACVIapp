/**
 * Configuración principal del mapa de locales con convenio ACVI.
 */
window.ACVI_CONFIG = {
  // ID de la hoja de cálculo de Google Sheets vinculada
  SHEET_ID: "1obY4hdzrBpFCeg0w51JJBg5q73Gqfr_pZlSZy-h_Rvo",

  // Nombre de la pestaña dentro del Google Sheet
  SHEET_NAME: "Locales",

  // URL opcional de la Web App de Google Apps Script (si preferís leer desde Apps Script en lugar de gviz)
  APPS_SCRIPT_URL: "",

  // Centro inicial del mapa (Rosario, Santa Fe, Argentina)
  DEFAULT_CENTER: {
    lat: -32.9468,
    lng: -60.6393,
    zoom: 14,
  },
};
