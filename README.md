# ACVI Pasos — Prototipo Web (GitHub Pages + Google Sheets)

Prototipo web estilo **Pasito** pensado para la asociación civil **ACVI** ([linktr.ee/somosacvi](https://linktr.ee/somosacvi)), donde la comunidad puede ver en un mapa los locales con convenio en Rosario y canjear pasos por beneficios.

## Contenido del ZIP

- `index.html`, `styles.css`, `app.js`: aplicación web estática lista para **GitHub Pages** (usa Leaflet + OpenStreetMap sin necesidad de compilar nada).
- `config.js`: archivo de configuración ya pre-vinculado con el `SHEET_ID` de tu planilla de Google Sheets.
- `data/locales-demo.json`: respaldo local automático por si no hay conexión.
- `apps-script/Code.gs`: script para pegar en Google Sheets (**Extensiones → Apps Script**) que habilita:
  - API JSON (`doGet`) para leer locales activos.
  - Registro automático de canjes (`doPost`) en la pestaña `Canjes`.
  - Menú **ACVI Pasos** dentro de la planilla con geocodificación automática de direcciones en Rosario y validación de datos.

---

## 1. Publicar en GitHub Pages

1. Creá un repositorio nuevo en GitHub (por ejemplo `acvi-pasos`).
2. Subí todos los archivos de esta carpeta (manteniendo `index.html` en la raíz).
3. Andá a **Settings → Pages**.
4. En **Build and deployment**, elegí **Deploy from a branch**, seleccioná `main` y la carpeta `/ (root)`, y guardá.
5. En unos segundos vas a tener la URL pública lista para probar desde el celular o la compu.

---

## 2. Cómo funciona la vinculación con Google Sheets

La web ya viene conectada a tu planilla mediante `SHEET_ID` en `config.js`.

- **Modo lectura directa (listo para usar):** la web consulta directamente la pestaña `Locales` de tu Google Sheet. Cada vez que agregues, edites o desactives un local (`activo = SI` / `NO`) en la planilla y recargues la web, el mapa se actualiza solo.
- **Modo completo con Apps Script (opcional recomendado):**
  1. Abrí la planilla en Google Sheets y entrá a **Extensiones → Apps Script**.
  2. Pegá el contenido de `apps-script/Code.gs` y guardá.
  3. Hacé clic en **Implementar → Nueva implementación → Aplicación web**.
  4. Configurá **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier usuario**.
  5. Copiá la URL terminada en `/exec` y pegala en `APPS_SCRIPT_URL` dentro de `config.js`.
  6. Con eso también se registrarán los canjes realizados desde la web en la pestaña `Canjes` y vas a tener el menú **ACVI Pasos → Geocodificar direcciones vacías** dentro de la planilla.
