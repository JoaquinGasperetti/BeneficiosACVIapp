(() => {
  const CFG = window.ACVI_CONFIG || {};
  const DEFAULT_CENTER = CFG.DEFAULT_CENTER || { lat: -32.9468, lng: -60.6393, zoom: 14 };

  const CATEGORY_STYLE = {
    "Gastronomía": { color: "#ea580c", icon: "☕" },
    "Gaming & Cultura": { color: "#2563eb", icon: "🎮" },
    "Coworking & Tech": { color: "#7c3aed", icon: "💻" },
    "Bienestar": { color: "#10b981", icon: "🥗" },
  };

  let allStores = [];
  let filteredStores = [];
  let selectedCategory = "all";
  let selectedStoreId = null;
  let userCoords = { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng, isRealGps: false };
  let map = null;
  let markersLayer = null;
  let userMarker = null;

  // DOM
  const syncStatusEl = document.getElementById("sync-status");
  const syncLabelEl = document.getElementById("sync-label");
  const searchInput = document.getElementById("search-input");
  const categoryChipsEl = document.getElementById("category-chips");
  const sortSelect = document.getElementById("sort-select");
  const btnLocate = document.getElementById("btn-locate");
  const btnRefresh = document.getElementById("btn-refresh");
  const resultsCountEl = document.getElementById("results-count");
  const locationHintEl = document.getElementById("location-hint");
  const storesListEl = document.getElementById("stores-list");
  const storeModalEl = document.getElementById("store-modal");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close");
  const listPanelEl = document.getElementById("list-panel");
  const mobBtnMap = document.getElementById("mob-btn-map");
  const mobBtnList = document.getElementById("mob-btn-list");

  function init() {
    initMap();
    bindEvents();
    loadStores();
  }

  function initMap() {
    map = L.map("map", { zoomControl: true }).setView(
      [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      DEFAULT_CENTER.zoom
    );

    // Esri World Street Map: no requiere API key y funciona abriendo index.html directo (file://)
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
      }
    ).addTo(map);

    markersLayer = L.layerGroup().addTo(map);
  }

  function bindEvents() {
    searchInput.addEventListener("input", () => applyFiltersAndRender());
    sortSelect.addEventListener("change", () => applyFiltersAndRender());
    btnRefresh.addEventListener("click", () => loadStores());
    btnLocate.addEventListener("click", requestUserLocation);

    modalCloseBtn.addEventListener("click", closeModal);
    storeModalEl.addEventListener("click", (e) => {
      if (e.target === storeModalEl) closeModal();
    });

    mobBtnMap.addEventListener("click", () => {
      listPanelEl.classList.remove("mobile-active");
      mobBtnMap.classList.add("active");
      mobBtnList.classList.remove("active");
      setTimeout(() => map.invalidateSize(), 150);
    });

    mobBtnList.addEventListener("click", () => {
      listPanelEl.classList.add("mobile-active");
      mobBtnList.classList.add("active");
      mobBtnMap.classList.remove("active");
    });
  }

  function setSyncState(state, text) {
    syncStatusEl.className = `sync-pill sync-${state}`;
    syncLabelEl.textContent = text;
  }

  async function loadStores() {
    setSyncState("loading", "Sincronizando...");
    try {
      let stores = null;

      if (CFG.APPS_SCRIPT_URL && CFG.APPS_SCRIPT_URL.trim()) {
        const res = await fetch(CFG.APPS_SCRIPT_URL.trim());
        const json = await res.json();
        if (json && json.ok && Array.isArray(json.locales)) {
          stores = normalizeStores(json.locales);
          setSyncState("live", "Apps Script en vivo");
        }
      }

      if (!stores && CFG.SHEET_ID && CFG.SHEET_ID.trim()) {
        stores = await fetchFromGoogleSheetJsonp(
          CFG.SHEET_ID.trim(),
          CFG.SHEET_NAME || "Locales"
        );
        setSyncState("live", "Google Sheets en vivo");
      }

      if (!stores || stores.length === 0) {
        throw new Error("Sin datos remotos");
      }

      allStores = stores;
    } catch (err) {
      console.warn("Usando respaldo local:", err);
      const demo = Array.isArray(window.ACVI_DEMO_LOCALES) ? window.ACVI_DEMO_LOCALES : [];
      allStores = normalizeStores(demo);
      setSyncState("demo", "Modo Demo local");
    }

    buildCategoryChips();
    applyFiltersAndRender();
    fitMapToStores();
  }

  /**
   * Carga la planilla de Google Sheets vía JSONP (funciona incluso abriendo index.html con file:// sin CORS).
   */
  function fetchFromGoogleSheetJsonp(sheetId, sheetName) {
    return new Promise((resolve, reject) => {
      const cbName = `acviGvizCb_${Date.now()}`;
      const script = document.createElement("script");
      let done = false;

      const cleanup = () => {
        delete window[cbName];
        if (script.parentNode) script.parentNode.removeChild(script);
      };

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error("Timeout al consultar Google Sheets"));
      }, 8000);

      window[cbName] = (payload) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();

        try {
          if (!payload || payload.status === "error") {
            reject(new Error("Google Sheets devolvió error"));
            return;
          }
          const cols = (payload.table.cols || []).map((c) =>
            String(c.label || c.id || "").trim().toLowerCase()
          );
          const rows = payload.table.rows || [];

          const rawObjects = rows
            .map((r) => {
              const obj = {};
              (r.c || []).forEach((cell, idx) => {
                const key = cols[idx] || `col_${idx}`;
                obj[key] = cell && cell.v !== null && cell.v !== undefined ? cell.v : "";
              });
              return obj;
            })
            .filter((item) => item.nombre && isStoreActive(item.activo));

          resolve(normalizeStores(rawObjects));
        } catch (e) {
          reject(e);
        }
      };

      script.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error("No se pudo cargar el script de Google Sheets"));
      };

      script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json;responseHandler:${cbName}&headers=1&sheet=${encodeURIComponent(sheetName)}`;
      document.head.appendChild(script);
    });
  }

  function isStoreActive(val) {
    const s = String(val || "").trim().toUpperCase();
    return s === "SI" || s === "SÍ" || s === "TRUE" || s === "1";
  }

  function normalizeStores(list) {
    return list
      .filter((item) => isStoreActive(item.activo))
      .map((item) => ({
        id: String(item.id || ""),
        nombre: String(item.nombre || "Local sin nombre"),
        categoria: String(item.categoria || "General"),
        descripcion: String(item.descripcion || ""),
        direccion: String(item.direccion || ""),
        barrio: String(item.barrio || ""),
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lng),
        horario: String(item.horario || "Consultar horario"),
        beneficio_acvi: String(item.beneficio_acvi || "Beneficio ACVI"),
        condiciones: String(item.condiciones || ""),
        instagram: String(item.instagram || ""),
        whatsapp: String(item.whatsapp || ""),
        web: String(item.web || ""),
        notas: String(item.notas || ""),
      }))
      .filter((item) => !Number.isNaN(item.lat) && !Number.isNaN(item.lng));
  }

  function buildCategoryChips() {
    const categories = Array.from(new Set(allStores.map((s) => s.categoria))).sort();
    categoryChipsEl.innerHTML = `<button class="chip ${selectedCategory === "all" ? "active" : ""}" data-category="all" type="button">Todos</button>`;
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip ${selectedCategory === cat ? "active" : ""}`;
      btn.dataset.category = cat;
      btn.textContent = cat;
      categoryChipsEl.appendChild(btn);
    });

    categoryChipsEl.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCategory = btn.dataset.category;
        categoryChipsEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
        btn.classList.add("active");
        applyFiltersAndRender();
      });
    });
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistance(meters) {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }

  function applyFiltersAndRender() {
    const q = searchInput.value.trim().toLowerCase();
    const sortBy = sortSelect.value;

    filteredStores = allStores
      .map((store) => ({
        ...store,
        distanceMeters: haversineMeters(userCoords.lat, userCoords.lng, store.lat, store.lng),
      }))
      .filter((store) => {
        const matchCat = selectedCategory === "all" || store.categoria === selectedCategory;
        const matchQuery =
          !q ||
          store.nombre.toLowerCase().includes(q) ||
          store.barrio.toLowerCase().includes(q) ||
          store.direccion.toLowerCase().includes(q) ||
          store.beneficio_acvi.toLowerCase().includes(q);
        return matchCat && matchQuery;
      });

    if (sortBy === "distance") {
      filteredStores.sort((a, b) => a.distanceMeters - b.distanceMeters);
    } else if (sortBy === "name") {
      filteredStores.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }

    renderList();
    renderMarkers();
  }

  function renderList() {
    resultsCountEl.textContent = `${filteredStores.length} ${filteredStores.length === 1 ? "local con convenio" : "locales con convenio"}`;
    locationHintEl.textContent = userCoords.isRealGps ? "Desde tu ubicación" : "Desde Centro";

    if (filteredStores.length === 0) {
      storesListEl.innerHTML = `<div class="empty-state">No hay locales que coincidan con tu búsqueda.</div>`;
      return;
    }

    storesListEl.innerHTML = "";
    filteredStores.forEach((store) => {
      const card = document.createElement("article");
      card.className = `store-card ${selectedStoreId === store.id ? "selected" : ""}`;
      card.innerHTML = `
        <div class="store-card-top">
          <span class="store-cat">${escapeHtml(store.categoria)}</span>
          <span class="store-dist">📍 ${formatDistance(store.distanceMeters)}</span>
        </div>
        <h3 class="store-name">${escapeHtml(store.nombre)}</h3>
        <p class="store-address">${escapeHtml(store.direccion)} · ${escapeHtml(store.barrio)}</p>
        <div class="store-benefit-box">
          🤝 ${escapeHtml(store.beneficio_acvi)}
        </div>
      `;

      card.addEventListener("click", () => {
        selectedStoreId = store.id;
        renderList();
        map.flyTo([store.lat, store.lng], 16, { duration: 0.45 });
        openStoreModal(store);
      });

      storesListEl.appendChild(card);
    });
  }

  function renderMarkers() {
    markersLayer.clearLayers();

    filteredStores.forEach((store) => {
      const style = CATEGORY_STYLE[store.categoria] || { color: "#2563eb", icon: "📍" };
      const divIcon = L.divIcon({
        className: "",
        html: `<div class="acvi-pin" style="background:${style.color}"><span>${style.icon}</span></div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -30],
      });

      const marker = L.marker([store.lat, store.lng], { icon: divIcon });
      marker.bindPopup(`
        <div class="popup-content">
          <h3>${escapeHtml(store.nombre)}</h3>
          <p>${escapeHtml(store.beneficio_acvi)}</p>
          <button class="popup-btn" type="button" data-open-id="${escapeHtml(store.id)}">Ver info del local</button>
        </div>
      `);

      marker.on("popupopen", () => {
        const btn = document.querySelector(`[data-open-id="${CSS.escape(store.id)}"]`);
        if (btn) {
          btn.addEventListener("click", () => openStoreModal(store));
        }
      });

      marker.addTo(markersLayer);
    });
  }

  function fitMapToStores() {
    if (filteredStores.length === 0) return;
    const bounds = L.latLngBounds(filteredStores.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }

  function requestUserLocation() {
    if (!navigator.geolocation) {
      alert("Tu navegador no soporta geolocalización.");
      return;
    }
    btnLocate.innerHTML = '⏳ <span class="hide-mobile">Ubicando...</span>';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        userCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          isRealGps: true,
        };
        if (userMarker) map.removeLayer(userMarker);
        userMarker = L.circleMarker([userCoords.lat, userCoords.lng], {
          radius: 8,
          fillColor: "#2563eb",
          color: "#ffffff",
          weight: 3,
          fillOpacity: 1,
        })
          .bindPopup("Tu ubicación actual")
          .addTo(map);

        map.flyTo([userCoords.lat, userCoords.lng], 15);
        btnLocate.innerHTML = '📍 <span class="hide-mobile">Cerca mío</span>';
        applyFiltersAndRender();
      },
      () => {
        btnLocate.innerHTML = '📍 <span class="hide-mobile">Cerca mío</span>';
        alert("No pudimos obtener tu ubicación. Mostramos distancias desde el centro de Rosario.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function openStoreModal(store) {
    const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`;
    const igHandle = store.instagram.replace(/^@/, "");
    const safeWeb = store.web && /^https?:\/\//i.test(store.web) ? store.web : "";

    modalBodyEl.innerHTML = `
      <span class="store-cat">${escapeHtml(store.categoria)}</span>
      <h2 id="modal-title" style="margin:8px 0 6px;font-family:'Plus Jakarta Sans',sans-serif;">${escapeHtml(store.nombre)}</h2>
      <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">${escapeHtml(store.descripcion)}</p>

      <div class="modal-meta">
        <span>📍 ${escapeHtml(store.direccion)} (${escapeHtml(store.barrio)})</span>
        <span>🕒 ${escapeHtml(store.horario)}</span>
      </div>

      <div class="modal-benefit-panel">
        <h4>Beneficio con convenio ACVI</h4>
        <p>${escapeHtml(store.beneficio_acvi)}</p>
        ${store.condiciones ? `<div class="modal-conditions">📋 ${escapeHtml(store.condiciones)}</div>` : ""}
      </div>

      <div class="modal-links">
        <a class="modal-link-btn primary" href="${gmapsUrl}" target="_blank" rel="noopener">🗺️ Cómo llegar</a>
        ${igHandle ? `<a class="modal-link-btn" href="https://instagram.com/${encodeURIComponent(igHandle)}" target="_blank" rel="noopener">📸 ${escapeHtml(store.instagram)}</a>` : ""}
        ${store.whatsapp ? `<a class="modal-link-btn" href="https://wa.me/${encodeURIComponent(store.whatsapp.replace(/\D/g, ""))}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
        ${safeWeb ? `<a class="modal-link-btn" href="${escapeHtml(safeWeb)}" target="_blank" rel="noopener">🌐 Web</a>` : ""}
      </div>
    `;

    storeModalEl.classList.remove("hidden");
  }

  function closeModal() {
    storeModalEl.classList.add("hidden");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  init();
})();
