/* SIMULATED maintenance records. Engineers are fictional. */
(function () {
  const M = (id, tr, date, type, eng, inspected, replaced, obs, next, status, comp) =>
    ({ id, trId: tr, date, type, engineer: eng, inspected, replaced, observations: obs, nextService: next, status, components: comp || [] });

  const records = [
    M('MNT-1001', 'TR-003', '2025-11-18', 'Preventive', 'Bharath S.', 'Tank, bushings, breather, oil', '—', 'Oil BDV within demo limit. Minor seepage at indicator flange noted.', '2026-05-18', 'Completed', ['tank', 'hvb', 'breather']),
    M('MNT-1002', 'TR-003', '2026-03-04', 'Corrective', 'Anitha R.', 'Silica-gel breather', 'Silica gel (BRE-1)', 'Silica gel saturated (pink). Replaced.', '2026-06-04', 'Completed', ['breather']),
    M('MNT-1003', 'TR-003', '2026-06-12', 'Corrective', 'Bharath S.', 'Oil-level indicator, gasket', 'Oil-level indicator (OLI-250-A)', 'Indicator dial stuck. Replaced; gasket reused due to kit shortage.', '2026-08-15', 'Completed', ['oli']),
    M('MNT-1004', 'TR-003', '2026-08-15', 'Preventive', 'Ramesh T.', 'Tank, radiators, OTI/WTI, oil level', '—', 'Preventive maintenance completed. Radiator fins dusty; cleaning advised.', '2026-11-15', 'Completed', ['cooling', 'tank', 'oli']),
    M('MNT-1005', 'TR-003', '2026-10-20', 'Inspection', 'Anitha R.', 'OTI, oil level, load readings', '—', 'High-temperature warning recorded at evening peak (sim). Low-oil warning logged. Top-up scheduled.', '2026-11-05', 'Follow-up pending', ['oli', 'tank']),
    M('MNT-1006', 'TR-001', '2026-07-09', 'Preventive', 'Senthil N.', 'Tank, bushings, earthing', '—', 'All readings normal.', '2027-01-09', 'Completed', ['tank']),
    M('MNT-1007', 'TR-002', '2026-05-22', 'Preventive', 'Ramesh T.', 'Tank, oil, breather', 'Silica gel (BRE-1)', 'Breather replaced.', '2026-11-22', 'Completed', ['breather']),
    M('MNT-1008', 'TR-004', '2026-09-02', 'Preventive', 'Bharath S.', 'Tank, radiators', '—', 'Normal.', '2027-03-02', 'Completed', ['cooling']),
    M('MNT-1009', 'TR-005', '2026-04-17', 'Corrective', 'Karthik V.', 'LV bushing', 'LV bushing (LVB-1)', 'Cracked LV bushing replaced.', '2026-10-17', 'Overdue', ['lvb']),
    M('MNT-1010', 'TR-006', '2026-08-01', 'Preventive', 'Senthil N.', 'Tank, oil', '—', 'Normal.', '2027-02-01', 'Completed', ['tank']),
    M('MNT-1011', 'TR-007', '2026-09-28', 'Inspection', 'Anitha R.', 'Load survey', '—', 'Sustained load above 90% at evening peak (sim). Load balancing proposed.', '2026-11-10', 'Follow-up pending', ['windings']),
    M('MNT-1012', 'TR-008', '2026-06-30', 'Preventive', 'Ramesh T.', 'Tank, bushings', '—', 'Normal.', '2026-12-30', 'Completed', ['tank']),
    M('MNT-1013', 'TR-009', '2026-03-19', 'Preventive', 'Bharath S.', 'Tank, oil BDV', 'Transformer oil top-up (TO-IEC-50)', 'Oil topped up 40 L.', '2026-09-19', 'Overdue', ['tank']),
    M('MNT-1014', 'TR-010', '2026-07-21', 'Preventive', 'Selvam P.', 'Tank, radiators', '—', 'Normal.', '2027-01-21', 'Completed', ['cooling']),
    M('MNT-1015', 'TR-011', '2026-05-05', 'Preventive', 'Senthil N.', 'Tank, breather', '—', 'Normal.', '2026-11-05', 'Scheduled', ['breather']),
    M('MNT-1016', 'TR-012', '2026-10-11', 'Inspection', 'Divya M.', 'WTI, load', '—', 'Winding temperature high at peak (sim). Thermal survey requested.', '2026-11-08', 'Follow-up pending', ['windings']),
    M('MNT-1017', 'TR-013', '2026-08-26', 'Preventive', 'Ramesh T.', 'Tank, oil', '—', 'Normal.', '2027-02-26', 'Completed', ['tank']),
    M('MNT-1018', 'TR-014', '2026-02-14', 'Corrective', 'Karthik V.', 'HV bushing', 'HV bushing (HVB-11)', 'Chipped porcelain replaced.', '2026-08-14', 'Overdue', ['hvb']),
    M('MNT-1019', 'TR-015', '2026-09-15', 'Inspection', 'Anitha R.', 'Oil level, gasket', '—', 'Oil seepage at drain valve (sim). Gasket kit requested.', '2026-11-03', 'Follow-up pending', ['tank']),
    M('MNT-1020', 'TR-016', '2026-06-08', 'Preventive', 'Senthil N.', 'Tank, earthing', '—', 'Normal.', '2026-12-08', 'Completed', ['tank']),
    M('MNT-1021', 'TR-017', '2026-10-29', 'Corrective', 'Priya S.', 'Telemetry unit', '—', 'Remote telemetry unit not reporting (sim). Modem replacement pending.', '2026-11-04', 'Follow-up pending', ['protection']),
    M('MNT-1022', 'TR-018', '2026-04-30', 'Preventive', 'Ramesh T.', 'Tank, radiators', '—', 'Normal.', '2026-10-30', 'Overdue', ['cooling']),
    M('MNT-1023', 'TR-020', '2026-07-14', 'Preventive', 'Bharath S.', 'Tank, bushings, oil', '—', 'Normal.', '2027-01-14', 'Completed', ['tank'])
    // TR-019 intentionally has no records -> demonstrates the "missing historical data" state.
  ];

  // SIMULATED risk estimates (0-100). Not a validated predictive model.
  const risk = {
    'TR-001': 18, 'TR-002': 22, 'TR-003': 64, 'TR-004': 15, 'TR-005': 47, 'TR-006': 12, 'TR-007': 71,
    'TR-008': 20, 'TR-009': 44, 'TR-010': 17, 'TR-011': 25, 'TR-012': 68, 'TR-013': 14, 'TR-014': 49,
    'TR-015': 58, 'TR-016': 16, 'TR-017': null, 'TR-018': 39, 'TR-019': null, 'TR-020': 19
  };

  window.GRIDOPS_DATA.maintenance = records;
  window.GRIDOPS_DATA.risk = risk;
})();
