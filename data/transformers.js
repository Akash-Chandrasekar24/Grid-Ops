/* SIMULATED transformer assets. Positions are placed inside the documented demo
 * area (config.pilotArea) by metre offsets. They are NOT real TNEB equipment locations. */
(function () {
  const G = window.GRIDOPS_GEO;
  const C = window.GRIDOPS_CONFIG.pilotArea.center;

  // id, east(m), north(m), kVA, consumers, feeder, initial status
  const rows = [
    ['TR-001', -520, 380, 160, 118, 'F1', 'healthy'],
    ['TR-002', -260, 420, 200, 142, 'F1', 'healthy'],
    ['TR-003',   40, 180, 200, 150, 'F1', 'healthy'],
    ['TR-004',  300, 400, 250, 176, 'F3', 'healthy'],
    ['TR-005',  560, 300, 160, 104, 'F3', 'healthy'],
    ['TR-006', -600,  80, 100,  72, 'F1', 'healthy'],
    ['TR-007', -330, 110, 250, 188, 'F1', 'warning'],
    ['TR-008',  260,  60, 200, 138, 'F3', 'healthy'],
    ['TR-009',  520,  20, 160, 110, 'F3', 'healthy'],
    ['TR-010', -480, -200, 200, 131, 'F2', 'healthy'],
    ['TR-011', -180, -150, 160, 97, 'F1', 'healthy'],
    ['TR-012',  120, -230, 315, 214, 'F3', 'warning'],
    ['TR-013',  420, -260, 200, 126, 'F3', 'healthy'],
    ['TR-014',  650, -180, 100,  64, 'F3', 'healthy'],
    ['TR-015', -560, -470, 250, 170, 'F2', 'warning'],
    ['TR-016', -250, -480, 160, 102, 'F2', 'healthy'],
    ['TR-017',   60, -520, 200, 133, 'F2', 'offline'],
    ['TR-018',  360, -540, 160,  99, 'F3', 'healthy'],
    ['TR-019',  620, -480, 100,  58, 'F3', 'healthy'],
    ['TR-020',  -60, 520, 200, 145, 'F1', 'healthy']
  ];

  const feeders = {
    F1: { id: 'F1', name: '11 kV Feeder TN-F1 (sim)', substation: 'SS-A', order: ['TR-020', 'TR-002', 'TR-001', 'TR-006', 'TR-007', 'TR-011', 'TR-003'] },
    F2: { id: 'F2', name: '11 kV Feeder TN-F2 (sim)', substation: 'SS-A', order: ['TR-010', 'TR-015', 'TR-016', 'TR-017'] },
    F3: { id: 'F3', name: '11 kV Feeder TN-F3 (sim)', substation: 'SS-B', order: ['TR-019', 'TR-018', 'TR-013', 'TR-014', 'TR-009', 'TR-012', 'TR-008', 'TR-005', 'TR-004'] }
  };

  const substations = [
    { id: 'SS-A', name: '33/11 kV Substation A (simulated)', coords: G.offset(C, -950, 700), feeders: ['F1', 'F2'] },
    { id: 'SS-B', name: '33/11 kV Substation B (simulated)', coords: G.offset(C, 980, -820), feeders: ['F3'] }
  ];

  const makes = ['Demo OEM A', 'Demo OEM B', 'Demo OEM C'];
  const transformers = rows.map((r, i) => {
    const [id, e, n, kva, consumers, feeder, status] = r;
    return {
      id,
      name: id + ' · ' + kva + ' kVA distribution transformer',
      location: 'Thillai Nagar, Hosur (demo area)',
      coords: G.offset(C, e, n),
      offset: [e, n],
      capacityKVA: kva,
      consumers,
      feeder,
      substation: feeders[feeder].substation,
      initialStatus: status,
      ratio: '11 kV / 433 V',
      cooling: 'ONAN',
      make: makes[i % 3],
      installYear: 2008 + (i * 3) % 14,
      sensorOnline: status !== 'offline',
      pillars: id === 'TR-003' ? ['DP-03-A', 'DP-03-B', 'DP-03-C'] : []
    };
  });

  // Demonstration thresholds for this SIMULATED 11 kV/433 V ONAN unit family.
  // Not universal: real limits depend on transformer design and utility practice.
  const thresholds = {
    oilTemp: { warn: 90, alarm: 100, unit: '°C', label: 'Oil temperature' },
    windingTemp: { warn: 105, alarm: 118, unit: '°C', label: 'Winding temperature' },
    load: { warn: 90, alarm: 100, unit: '%', label: 'Load' },
    voltage: { low: 407, high: 459, nominal: 433, unit: 'V', label: 'LV output voltage' },
    oilLevel: { min: 30, unit: '% of gauge', label: 'Oil level' }
  };

  const components = [
    { id: 'tank', name: 'Main tank', code: 'CMP-TANK' },
    { id: 'windings', name: 'Windings', code: 'CMP-WDG' },
    { id: 'hvb', name: 'HV bushings', code: 'CMP-HVB' },
    { id: 'lvb', name: 'LV bushings', code: 'CMP-LVB' },
    { id: 'cooling', name: 'Cooling radiators', code: 'CMP-RAD' },
    { id: 'oli', name: 'Oil-level indicator', code: 'CMP-OLI' },
    { id: 'protection', name: 'Protection devices', code: 'CMP-PROT' },
    { id: 'breather', name: 'Silica-gel breather', code: 'CMP-BRE' }
  ];

  window.GRIDOPS_DATA.transformers = transformers;
  window.GRIDOPS_DATA.feeders = feeders;
  window.GRIDOPS_DATA.substations = substations;
  window.GRIDOPS_DATA.thresholds = thresholds;
  window.GRIDOPS_DATA.components = components;
})();
