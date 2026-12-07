/* SIMULATED EB stores / stations and spare-part stock. Not real TNEB store data. */
(function () {
  const G = window.GRIDOPS_GEO;
  const C = window.GRIDOPS_CONFIG.pilotArea.center;

  const stations = [
    { id: 'ST-A', name: 'Station A — Thillai Nagar section store', short: 'Station A', coords: G.offset(C, 2100, 2150), roadKm: 3, etaMin: 12, responsible: true },
    { id: 'ST-B', name: 'Station B — Hosur division store', short: 'Station B', coords: G.offset(C, -6000, 5300), roadKm: 8, etaMin: 25 },
    { id: 'ST-C', name: 'Station C — SIPCOT area store', short: 'Station C', coords: G.offset(C, 8500, -8500), roadKm: 12, etaMin: 40 },
    { id: 'ST-D', name: 'Station D — Krishnagiri road store', short: 'Station D', coords: G.offset(C, -12700, -12700), roadKm: 18, etaMin: 55 }
  ];

  const parts = [
    { partNo: 'OLI-250-A', name: 'Oil level indicator (magnetic, dial)', compat: '160–250 kVA ONAN', critical: true, reorder: 2, alt: 'OLI-250-B' },
    { partNo: 'OLI-250-B', name: 'Oil level indicator (prismatic, alt.)', compat: '160–250 kVA ONAN (needs adapter AD-OLI-1)', critical: false, reorder: 1, alt: 'OLI-250-A' },
    { partNo: 'TO-IEC-50', name: 'Transformer oil, 50 L drum', compat: 'All ONAN units', critical: true, reorder: 6 },
    { partNo: 'GK-200', name: 'Gasket kit, tank cover & indicator', compat: '100–315 kVA', critical: true, reorder: 3 },
    { partNo: 'HVB-11', name: '11 kV HV bushing assembly', compat: '100–315 kVA', critical: true, reorder: 3 },
    { partNo: 'LVB-1', name: 'LV bushing assembly', compat: '100–315 kVA', critical: false, reorder: 4 },
    { partNo: 'SA-9', name: 'Surge arrester 9 kV', compat: '11 kV systems', critical: true, reorder: 6 },
    { partNo: 'DOF-11', name: '11 kV drop-out fuse unit', compat: '11 kV systems', critical: true, reorder: 6 },
    { partNo: 'LTF-200', name: 'LT fuse set, 200 A', compat: 'Distribution pillars', critical: false, reorder: 10 },
    { partNo: 'BRE-1', name: 'Silica-gel breather 1 kg', compat: '100–315 kVA', critical: false, reorder: 4 },
    { partNo: 'OTI-150', name: 'Oil temperature indicator', compat: '100–315 kVA', critical: false, reorder: 2 },
    { partNo: 'WTI-150', name: 'Winding temperature indicator', compat: '200–315 kVA', critical: false, reorder: 2 }
  ];

  // stock[stationId][partNo] = available quantity (reserved starts at 0)
  const stock = {
    'ST-A': { 'OLI-250-A': 0, 'OLI-250-B': 0, 'TO-IEC-50': 9, 'GK-200': 4, 'HVB-11': 2, 'LVB-1': 5, 'SA-9': 7, 'DOF-11': 8, 'LTF-200': 14, 'BRE-1': 3, 'OTI-150': 1, 'WTI-150': 2 },
    'ST-B': { 'OLI-250-A': 4, 'OLI-250-B': 1, 'TO-IEC-50': 22, 'GK-200': 6, 'HVB-11': 5, 'LVB-1': 9, 'SA-9': 12, 'DOF-11': 15, 'LTF-200': 30, 'BRE-1': 6, 'OTI-150': 3, 'WTI-150': 2 },
    'ST-C': { 'OLI-250-A': 2, 'OLI-250-B': 0, 'TO-IEC-50': 14, 'GK-200': 2, 'HVB-11': 1, 'LVB-1': 3, 'SA-9': 5, 'DOF-11': 4, 'LTF-200': 9, 'BRE-1': 2, 'OTI-150': 0, 'WTI-150': 1 },
    'ST-D': { 'OLI-250-A': 7, 'OLI-250-B': 3, 'TO-IEC-50': 30, 'GK-200': 9, 'HVB-11': 6, 'LVB-1': 11, 'SA-9': 18, 'DOF-11': 20, 'LTF-200': 40, 'BRE-1': 8, 'OTI-150': 4, 'WTI-150': 3 }
  };

  // Simulated monthly consumption history for analytics (last 6 months)
  const consumption = {
    months: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
    series: {
      'TO-IEC-50': [6, 9, 5, 7, 8, 11],
      'OLI-250-A': [1, 2, 0, 1, 1, 2],
      'GK-200': [2, 3, 1, 2, 2, 3],
      'LTF-200': [12, 15, 9, 10, 14, 17],
      'DOF-11': [4, 6, 8, 7, 5, 4]
    },
    shortageEvents: [1, 2, 0, 1, 2, 3]
  };

  window.GRIDOPS_DATA.stations = stations;
  window.GRIDOPS_DATA.parts = parts;
  window.GRIDOPS_DATA.stock = stock;
  window.GRIDOPS_DATA.consumption = consumption;
})();
