/**
 * Configuración principal del prototipo ACVI Pasos.
 * Podés editar estos valores sin tocar la lógica de la app.
 */
window.ACVI_CONFIG = {
  // ID de la hoja de cálculo de Google Sheets vinculada (extraído de su URL)
  SHEET_ID: "1obY4hdzrBpFCeg0w51JJBg5q73Gqfr_pZlSZy-h_Rvo",

  // Nombre de la pestaña dentro del Google Sheet
  SHEET_NAME: "Locales",

  // URL de la Web App de Google Apps Script (opcional para lectura, necesaria para guardar canjes en la hoja 'Canjes').
  // Ejemplo: "https://script.google.com/macros/s/AKfycb.../exec"
  APPS_SCRIPT_URL: "",

  // Conversión estilo Pasito: 1.000 pasos = 1 pasito
  PASOS_POR_PASITO: 1000,

  // Centro inicial del mapa (Rosario, Santa Fe, Argentina)
  DEFAULT_CENTER: {
    lat: -32.9468,
    lng: -60.6393,
    zoom: 14,
  },

  // Tiempo de validez del código de canje en segundos (10 minutos)
  REDEEM_TIMER_SECONDS: 600,
};
