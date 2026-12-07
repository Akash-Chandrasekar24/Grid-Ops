/* GridOps AI — global configuration.
 * Everything in this prototype is SIMULATED demonstration data.
 * Edit the pilot-area centre here if you verify a more precise Thillai Nagar position.
 */
window.GRIDOPS_CONFIG = {
  appName: 'GridOps AI',
  org: 'TNEB / TNPDCL (proposed demonstration)',
  demoDate: '2026-11-02',

  // Approximate Hosur town centre.
  hosurCenter: [77.8253, 12.7409],

  // Approximate demonstration area. Public references place Thillai Nagar on
  // Bagalur Road, opposite the Hosur City Municipal Corporation office.
  // This point is an APPROXIMATION for the demo, not a surveyed boundary.
  pilotArea: {
    name: 'Thillai Nagar (demo area)',
    center: [77.8305, 12.7448],
    radiusM: 900,
    note: 'Approximate demo area near Bagalur Road. Verify with a geocoder before any real use.'
  },

  initialCamera: { center: [77.825, 12.74], zoom: 14, pitch: 60, bearing: -25 },
  pilotCamera: { zoom: 15.6, pitch: 62, bearing: -30 },

  map: {
    // Vector style with roads, labels and building footprints (OpenMapTiles schema).
    standardStyle: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    fallbackStyle: 'https://tiles.openfreemap.org/styles/liberty',
    satelliteTiles: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    terrainTiles: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    loadTimeoutMs: 12000
  },

  sla: {
    targetSec: 4 * 3600,            // restoration target 04:00:00
    atRiskPct: 0.5,                 // "At Risk" once 50% of target has elapsed
    escalationThresholdSec: 2 * 3600 + 15 * 60 // escalate if repair incomplete after 02:15:00
  },

  sim: {
    stepMs: 2200,                   // real milliseconds per simulation step at 1x
    speeds: [1, 2, 5]
  }
};

// Small geo helper shared by the data files: offset in metres -> [lng, lat]
window.GRIDOPS_GEO = {
  offset(center, east, north) {
    const lat = center[1] + north / 111320;
    const lng = center[0] + east / (111320 * Math.cos(center[1] * Math.PI / 180));
    return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
  },
  circle(center, radiusM, steps = 28) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      pts.push(this.offset(center, Math.cos(a) * radiusM, Math.sin(a) * radiusM));
    }
    return pts;
  },
  distanceKm(a, b) {
    const R = 6371, toR = d => d * Math.PI / 180;
    const dLat = toR(b[1] - a[1]), dLng = toR(b[0] - a[0]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[1])) * Math.cos(toR(b[1])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
};

window.GRIDOPS_DATA = {};
