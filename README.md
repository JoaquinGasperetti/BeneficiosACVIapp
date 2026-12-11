# ACVI Locales — Prototipo Web (GitHub Pages + Google Sheets)

Prototipo web para la asociación civil **ACVI** ([linktr.ee/somosacvi](https://linktr.ee/somosacvi)) que muestra en un mapa interactivo los locales cercanos con convenio vigente, sus beneficios y datos de contacto, administrado desde Google Sheets.

## Contenido del ZIP

- `index.html`, `styles.css`, `app.js`: aplicación web estática lista para **GitHub Pages** (Leaflet + OpenStreetMap, sin necesidad de compilar nada).
- `config.js`: archivo de configuración ya pre-vinculado con el `SHEET_ID` de tu planilla de Google Sheets.
- `data/locales-demo.json`: respaldo local automático por si no hay conexión.
- `apps-script/Code.gs`: script para pegar en Google Sheets (**Extensiones → Apps Script**) con menú **ACVI Locales** para geocodificar direcciones automáticamente (`lat`/`lng`), validar datos y exponer un endpoint JSON (`doGet`).

---

## 1. Publicar en GitHub Pages

1. Creá un repositorio nuevo en GitHub (por ejemplo `acvi-locales`).
2. Subí todos los archivos de esta carpeta manteniendo `index.html` en la raíz.
3. Andá a **Settings → Pages**.
4. En **Build and deployment**, elegí **Deploy from a branch**, seleccioná `main` y la carpeta `/ (root)`, y guardá.

---

## 2. Vinculación con Google Sheets

La web ya viene conectada a tu planilla mediante `SHEET_ID` en `config.js`:

- Cada vez que agregues, edites o desactives un local (`activo = SI` / `NO`) en la pestaña `Locales` de Google Sheets y recargues la web, el mapa se actualiza automáticamente.
- Si querés geocodificar direcciones nuevas en Rosario con un clic desde la planilla, pegá `apps-script/Code.gs` en **Extensiones → Apps Script** y recargá la hoja para ver el menú **ACVI Locales**.
