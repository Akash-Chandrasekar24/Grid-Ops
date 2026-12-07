/* GridOps AI — 3D Hosur map. Real base-map geography (OSM data via CARTO vector tiles)
 * with clearly labelled SIMULATED equipment overlays. */
(function () {
  const GO = window.GridOps;
  const CFG = window.GRIDOPS_CONFIG;
  const D = window.GRIDOPS_DATA;
  const G = window.GRIDOPS_GEO;

  const ICON_TR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7V3.5M12 7V2.5M15.5 7V3.5"/><rect x="5" y="7" width="14" height="13" rx="2"/><path d="M8 11.5h8M8 15h8"/></svg>';
  const STATUS_GLYPH = { healthy: '', warning: '!', critical: '!!', offline: '×' };

  const M = GO.Map = {
    map: null, ready: false, failed: false, failMsg: '',
    markers: { tr: {}, eng: {}, st: {}, ss: {} }, outageMarker: null,
    layers: { transformers: true, substations: true, consumers: true, outages: true, engineers: true, inventory: false, network: true },
    is3d: true, satellite: false, terrain: false, buildingsLayer: null, firstSymbol: null
  };

  M.init = function (container) {
    if (!window.maplibregl) return M.fail('The map library did not load. Check that vendor/maplibre-gl.js is present.');
    try {
      M.map = new maplibregl.Map({
        container, style: CFG.map.standardStyle,
        center: CFG.initialCamera.center, zoom: CFG.initialCamera.zoom, pitch: CFG.initialCamera.pitch, bearing: CFG.initialCamera.bearing,
        maxPitch: 75, attributionControl: { compact: true }, antialias: true
      });
    } catch (e) {
      return M.fail('3D map needs WebGL, which is not available in this browser.');
    }
    let stage = 0; // 0 = primary style, 1 = fallback style, 2 = offline canvas
    const setup = () => {
      if (M.ready) return;
      M.ready = true;
      const wrap = document.querySelector('.map-fail'); if (wrap) wrap.remove();
      M.addLayers(); M.buildMarkers(); M.sync();
    };
    const goOffline = () => {
      if (M.ready) return;
      stage = 2; M.offline = true;
      M.map.setStyle({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0b1727' } }] });
      M.map.once('style.load', () => { setup(); M.banner('Base-map tiles could not be loaded (offline or blocked). Simulated overlays are shown on a blank canvas; the rest of the app works normally.'); });
    };
    M.map.on('style.load', () => { if (stage < 2) setup(); });
    M.map.on('error', (e) => {
      if (M.ready) return;
      console.warn('Map style error', e && e.error && e.error.message);
      if (stage === 0) { stage = 1; M.map.setStyle(CFG.map.fallbackStyle); }
      else if (stage === 1) goOffline();
    });
    setTimeout(() => { if (!M.ready) goOffline(); }, CFG.map.loadTimeoutMs);
  };

  M.banner = function (msg) {
    const el = document.getElementById('map');
    if (!el || el.querySelector('.map-banner')) return;
    const d = document.createElement('div'); d.className = 'map-banner'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>' + msg + '</span><button type="button" class="btn btn-sm" data-action="map-retry">Retry</button>';
    el.appendChild(d);
  };

  M.fail = function (msg) {
    M.failed = true; M.failMsg = msg;
    const el = document.getElementById('map');
    if (el && !el.querySelector('.map-fail')) {
      const d = document.createElement('div'); d.className = 'map-fail'; d.setAttribute('role', 'alert');
      d.innerHTML = '<strong>Map unavailable</strong><p>' + msg + '</p><button class="btn btn-sm" data-action="map-retry">Try again</button>';
      el.appendChild(d);
    }
  };

  function vectorSourceId(style) {
    const e = Object.entries(style.sources).find(([, v]) => v.type === 'vector');
    return e ? e[0] : null;
  }

  M.addLayers = function () {
    const map = M.map; const style = map.getStyle();
    const firstSymbol = (style.layers.find(l => l.type === 'symbol') || {}).id;
    M.firstSymbol = firstSymbol;

    // Satellite imagery (toggle)
    map.addSource('gx-sat', { type: 'raster', tiles: [CFG.map.satelliteTiles], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri' });
    map.addLayer({ id: 'gx-sat', type: 'raster', source: 'gx-sat', layout: { visibility: 'none' } }, firstSymbol);

    // 3D buildings from the base-map vector tiles, where footprints exist
    const vs = vectorSourceId(style);
    if (vs) {
      try {
        map.addLayer({
          id: 'gx-buildings', type: 'fill-extrusion', source: vs, 'source-layer': 'building', minzoom: 13,
          paint: {
            'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], ['get', 'height'], 6], 0, '#16283c', 30, '#24405e'],
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 6],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
            'fill-extrusion-opacity': 0.82
          }
        }, firstSymbol);
        M.buildingsLayer = 'gx-buildings';
      } catch (e) { console.warn('Buildings layer unavailable', e); }
    }

    // Terrain elevation source (toggle)
    map.addSource('gx-dem', { type: 'raster-dem', tiles: [CFG.map.terrainTiles], encoding: 'terrarium', tileSize: 256, maxzoom: 14 });

    // Demo area outline
    map.addSource('gx-pilot', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [G.circle(CFG.pilotArea.center, CFG.pilotArea.radiusM, 64)] } } });
    map.addLayer({ id: 'gx-pilot-line', type: 'line', source: 'gx-pilot', paint: { 'line-color': '#00D4AA', 'line-width': 1.5, 'line-dasharray': [3, 3], 'line-opacity': 0.7 } });

    // Consumer clusters
    map.addSource('gx-clusters', { type: 'geojson', data: M.clusterData() });
    map.addLayer({ id: 'gx-clusters-fill', type: 'fill', source: 'gx-clusters', paint: {
      'fill-color': ['match', ['get', 'state'], 'affected', '#FF5C70', 'restoring', '#F5B544', '#25D9A1'],
      'fill-opacity': ['match', ['get', 'state'], 'affected', 0.3, 'restoring', 0.22, 0.06] } });
    map.addLayer({ id: 'gx-clusters-line', type: 'line', source: 'gx-clusters', paint: {
      'line-color': ['match', ['get', 'state'], 'affected', '#FF5C70', 'restoring', '#F5B544', '#25D9A1'], 'line-width': 1, 'line-opacity': 0.5 } });

    // Schematic feeders (simulated)
    map.addSource('gx-feeders', { type: 'geojson', data: M.feederData() });
    map.addLayer({ id: 'gx-feeders', type: 'line', source: 'gx-feeders', layout: { 'line-cap': 'round' }, paint: {
      'line-color': ['match', ['get', 'state'], 'dead', '#FF5C70', '#38BDF8'], 'line-width': ['match', ['get', 'state'], 'dead', 3, 2],
      'line-opacity': 0.8, 'line-dasharray': [2, 1.5] } });

    // Distribution pillars for TR-003
    map.addSource('gx-pillars', { type: 'geojson', data: M.pillarData() });
    map.addLayer({ id: 'gx-pillars', type: 'circle', source: 'gx-pillars', paint: {
      'circle-radius': 5, 'circle-color': ['match', ['get', 'state'], 'dead', '#FF5C70', 'live', '#25D9A1', '#94A3B8'],
      'circle-stroke-color': '#08111F', 'circle-stroke-width': 2 } });

    M.applyLayerVisibility();
  };

  M.clusterData = function () {
    const S = GO.S; const inc = GO.sel.liveIncident();
    return { type: 'FeatureCollection', features: S.transformers.map(t => {
      let state = 'normal';
      if (inc && inc.trId === t.id && !inc.resolvedAt) state = inc.restoration.metersRestored > 0 ? 'restoring' : 'affected';
      const r = 55 + t.consumers * 0.5;
      return { type: 'Feature', properties: { id: t.id, state }, geometry: { type: 'Polygon', coordinates: [G.circle(G.offset(t.coords, 30, -40), r)] } };
    }) };
  };
  M.feederData = function () {
    const S = GO.S; const feats = [];
    Object.values(D.feeders).forEach(f => {
      const ss = D.substations.find(s => s.id === f.substation);
      let prev = ss.coords;
      f.order.forEach(id => {
        const t = S.transformers.find(x => x.id === id);
        const dead = t.status === 'critical' && t.telemetry.voltage === 0;
        feats.push({ type: 'Feature', properties: { feeder: f.id, to: id, state: dead ? 'dead' : 'live' }, geometry: { type: 'LineString', coordinates: [prev, t.coords] } });
        prev = t.coords;
      });
    });
    return { type: 'FeatureCollection', features: feats };
  };
  M.pillarData = function () {
    const tr = GO.sel.tr('TR-003'); const inc = GO.sel.liveIncident();
    const offs = { 'DP-03-A': [-60, -110], 'DP-03-B': [110, -60], 'DP-03-C': [40, -170] };
    return { type: 'FeatureCollection', features: tr.pillars.map(p => {
      let state = 'live';
      if (inc && !inc.resolvedAt) {
        const restored = inc.restoration.metersRestored;
        if (restored === 0) state = 'dead';
        else if (p === 'DP-03-B' && inc.restoration.downstream !== 'resolved') state = 'dead';
      }
      return { type: 'Feature', properties: { id: p, state }, geometry: { type: 'Point', coordinates: G.offset(tr.coords, offs[p][0], offs[p][1]) } };
    }) };
  };

  function setCls(el, cls) { const keep = Array.from(el.classList).filter(c => c.startsWith('maplibregl-')); el.className = keep.concat(cls.split(' ').filter(Boolean)).join(' '); }
  function mk(el, coords) { return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(coords).addTo(M.map); }

  M.buildMarkers = function () {
    const S = GO.S;
    S.transformers.forEach(t => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'trm'; el.dataset.action = 'select-tr'; el.dataset.id = t.id;
      el.innerHTML = '<span class="trm-pulse" aria-hidden="true"></span><span class="trm-icon">' + ICON_TR + '<b class="trm-glyph"></b></span><span class="trm-id">' + t.id + '</span>';
      M.markers.tr[t.id] = mk(el, t.coords);
    });
    D.substations.forEach(s => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'ssm'; el.dataset.action = 'noop';
      el.setAttribute('aria-label', s.name);
      el.innerHTML = '<span class="ssm-icon"><i data-lucide="zap"></i></span><span class="ssm-id">' + s.id + ' <em>sim</em></span>';
      M.markers.ss[s.id] = mk(el, s.coords);
    });
    D.stations.forEach(s => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'stm'; el.dataset.action = 'select-station'; el.dataset.id = s.id;
      el.innerHTML = '<span class="stm-icon"><i data-lucide="warehouse"></i></span><span class="stm-id">' + s.short + '<em></em></span>';
      M.markers.st[s.id] = mk(el, s.coords);
    });
    S.engineers.forEach(e => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'engm'; el.dataset.action = 'select-eng'; el.dataset.id = e.id;
      el.innerHTML = '<span class="engm-dot">' + e.name.split(' ').map(x => x[0]).join('').slice(0, 2) + '</span>';
      M.markers.eng[e.id] = mk(el, e.pos);
    });
    const ol = document.createElement('div'); ol.className = 'outage-label'; ol.setAttribute('role', 'status');
    M.outageMarker = new maplibregl.Marker({ element: ol, anchor: 'bottom-left', offset: [20, -44] }).setLngLat(GO.sel.tr('TR-003').coords);
    if (window.lucide) window.lucide.createIcons();
  };

  M.rebuildMarkers = function () {
    // after a reset the domain objects are new; re-bind positions/classes
    if (!M.ready) return;
    Object.values(M.markers.eng).forEach(m => m.remove()); M.markers.eng = {};
    GO.S.engineers.forEach(e => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'engm'; el.dataset.action = 'select-eng'; el.dataset.id = e.id;
      el.innerHTML = '<span class="engm-dot">' + e.name.split(' ').map(x => x[0]).join('').slice(0, 2) + '</span>';
      M.markers.eng[e.id] = mk(el, e.pos);
    });
  };

  function engPos(e, clock) {
    if (!e.move) return e.pos;
    const k = Math.max(0, Math.min(1, (clock - e.move.start) / Math.max(1, e.move.dur)));
    const p = [e.move.from[0] + (e.move.to[0] - e.move.from[0]) * k, e.move.from[1] + (e.move.to[1] - e.move.from[1]) * k];
    if (k >= 1) { e.pos = e.move.to; }
    return p;
  }

  M.sync = function () {
    if (!M.ready) return;
    const S = GO.S, ui = GO.ui, sel = GO.sel;
    S.transformers.forEach(t => {
      const m = M.markers.tr[t.id]; if (!m) return;
      const el = m.getElement();
      const dim = ui.mapFilter && ui.mapFilter !== t.status;
      setCls(el, 'trm trm--' + t.status + (ui.sel && ui.sel.type === 'transformer' && ui.sel.id === t.id ? ' is-selected' : '') + (dim ? ' is-dim' : '') + (t.pendingVerification ? ' is-pending' : ''));
      el.querySelector('.trm-glyph').textContent = STATUS_GLYPH[t.status];
      el.setAttribute('aria-label', t.id + ', ' + t.status + (t.pendingVerification ? ', restored pending verification' : '') + ' (simulated asset)');
      el.style.display = M.layers.transformers ? '' : 'none';
    });
    Object.entries(M.markers.ss).forEach(([, m]) => { m.getElement().style.display = M.layers.substations ? '' : 'none'; });
    Object.entries(M.markers.st).forEach(([id, m]) => {
      const el = m.getElement(); el.style.display = M.layers.inventory ? '' : 'none';
      const s = S.stock[id][ui.invPart]; el.querySelector('em').textContent = ui.invPart + ': ' + (s ? s.available : 0);
      el.classList.toggle('is-empty', !s || s.available === 0);
      el.classList.toggle('is-selected', !!(ui.sel && ui.sel.type === 'station' && ui.sel.id === id));
    });
    S.engineers.forEach(e => {
      const m = M.markers.eng[e.id]; if (!m) return;
      const el = m.getElement();
      const show = M.layers.engineers && sel.onDuty(e, S.clock);
      el.style.display = show ? '' : 'none';
      setCls(el, 'engm engm--' + (e.availability === 'Assigned' ? 'assigned' : 'available') + (e.move ? ' is-moving' : ''));
      el.setAttribute('aria-label', e.name + ' (fictional engineer), ' + e.availability);
      el.title = e.name + ' · ' + e.availability + ' (fictional)';
      m.setLngLat(engPos(e, S.clock));
    });
    const set = (id, data) => { const s = M.map.getSource(id); if (s) s.setData(data); };
    set('gx-clusters', M.clusterData()); set('gx-feeders', M.feederData()); set('gx-pillars', M.pillarData());
    M.updateOutageLabel();
    M.applyLayerVisibility();
  };

  M.tick = function () {
    if (!M.ready) return;
    const S = GO.S;
    S.engineers.forEach(e => { const m = M.markers.eng[e.id]; if (m && e.move) m.setLngLat(engPos(e, S.clock)); });
    M.updateOutageLabel();
  };

  M.updateOutageLabel = function () {
    if (!M.outageMarker) return;
    const inc = GO.sel.liveIncident();
    const show = inc && !inc.resolvedAt && M.layers.outages;
    if (!show) { M.outageMarker.remove(); return; }
    const el = M.outageMarker.getElement();
    const restoring = inc.restoration.metersRestored > 0;
    const status = GO.sel.incidentStatus(inc);
    setCls(el, 'outage-label' + (restoring ? ' is-restoring' : ''));
    el.innerHTML = '<strong>' + inc.trId + '</strong><span class="ol-state">' + (restoring ? 'PARTIAL RESTORATION' : 'CRITICAL OUTAGE') + '</span>' +
      '<dl><dt>Affected consumers</dt><dd>' + (inc.affected - inc.restoration.metersRestored) + '</dd>' +
      '<dt>Outage duration</dt><dd>' + GO.fmt.dur(GO.S.clock - inc.detectedAt) + '</dd>' +
      '<dt>Status</dt><dd>' + status + '</dd></dl><small>Simulated</small>';
    M.outageMarker.setLngLat(GO.sel.tr(inc.trId).coords);
    if (!M.outageMarker._map) M.outageMarker.addTo(M.map);
  };

  M.applyLayerVisibility = function () {
    if (!M.ready) return;
    const v = (on) => on ? 'visible' : 'none';
    const map = M.map;
    ['gx-clusters-fill', 'gx-clusters-line', 'gx-pillars'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v(M.layers.consumers)));
    map.getLayer('gx-feeders') && map.setLayoutProperty('gx-feeders', 'visibility', v(M.layers.network));
    map.getLayer('gx-sat') && map.setLayoutProperty('gx-sat', 'visibility', v(M.satellite));
    M.buildingsLayer && map.getLayer(M.buildingsLayer) && map.setLayoutProperty(M.buildingsLayer, 'visibility', v(M.is3d));
  };

  M.flyTo = function (coords, zoom) {
    if (!M.ready) return;
    M.map.flyTo({ center: coords, zoom: zoom || 16.2, pitch: M.is3d ? 62 : 0, bearing: M.is3d ? -30 : 0, speed: 0.9, curve: 1.3, essential: true });
  };
  M.focusTr = function (id) { const t = GO.sel.tr(id); if (t) M.flyTo(t.coords); };
  M.reset = function () {
    if (!M.ready) return;
    const c = CFG.initialCamera;
    M.map.flyTo({ center: c.center, zoom: c.zoom, pitch: M.is3d ? c.pitch : 0, bearing: M.is3d ? c.bearing : 0, speed: 1.1, essential: true });
  };
  M.pilot = function () {
    if (!M.ready) return;
    const c = CFG.pilotCamera;
    M.map.flyTo({ center: CFG.pilotArea.center, zoom: c.zoom, pitch: M.is3d ? c.pitch : 0, bearing: M.is3d ? c.bearing : 0, speed: 1, essential: true });
  };
  M.toggle3d = function () {
    M.is3d = !M.is3d; if (!M.ready) return;
    M.map.easeTo({ pitch: M.is3d ? 60 : 0, bearing: M.is3d ? -25 : 0, duration: 700 });
    if (!M.is3d && M.terrain) M.toggleTerrain();
    M.applyLayerVisibility();
  };
  M.toggleSatellite = function () { M.satellite = !M.satellite; M.applyLayerVisibility(); };
  M.toggleTerrain = function () {
    if (!M.ready) return;
    M.terrain = !M.terrain;
    M.map.setTerrain(M.terrain ? { source: 'gx-dem', exaggeration: 1.6 } : null);
  };
  M.zoom = function (d) { if (M.ready) M.map.easeTo({ zoom: M.map.getZoom() + d, duration: 300 }); };
  M.resize = function () { if (M.map) M.map.resize(); };
})();
