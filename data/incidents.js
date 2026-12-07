/* SIMULATED historical incidents for the demo area plus analytics history.
 * The live demo incident (INC-2026-001) is created by the simulation engine. */
(function () {
  const I = (id, tr, type, cause, date, detected, durationMin, affected, engineer, sla) => ({
    id, trId: tr, location: 'Thillai Nagar, Hosur (demo area)', type, severity: durationMin > 180 ? 'Critical' : (affected > 100 ? 'High' : 'Medium'),
    confirmedCause: cause, date, detectedAt: detected, durationMin, affected, assigned: [engineer], slaMet: sla, status: 'Resolved', historic: true
  });

  const history = [
    I('INC-2026-0042', 'TR-007', 'Overload trip', 'Sustained overloading at evening peak', '2026-04-11', '19:42', 95, 188, 'Anitha R.', true),
    I('INC-2026-0052', 'TR-012', 'Winding insulation fault', 'Moisture ingress; dry-out performed', '2026-05-03', '07:15', 312, 214, 'Lakshmi Narayanan G.', false),
    I('INC-2026-0061', 'TR-005', 'LV bushing flashover', 'Cracked LV bushing', '2026-05-27', '14:05', 140, 104, 'Bharath S.', true),
    I('INC-2026-0074', 'TR-010', 'HT fuse failure', 'Lightning surge; DO fuse blown', '2026-06-19', '17:50', 70, 131, 'Anitha R.', true),
    I('INC-2026-0081', 'TR-003', 'High oil temperature alarm', 'Overload with low oil level (no outage)', '2026-07-30', '20:10', 0, 0, 'Bharath S.', true),
    I('INC-2026-0087', 'TR-015', 'Oil leak', 'Drain valve gasket failure', '2026-08-22', '11:30', 205, 170, 'Bharath S.', true),
    I('INC-2026-0093', 'TR-007', 'Overload trip', 'Sustained overloading at evening peak', '2026-09-17', '20:05', 110, 188, 'Ramesh T.', true),
    I('INC-2026-0096', 'TR-014', 'HV bushing damage', 'Bird fault on HV bushing', '2026-10-06', '06:40', 260, 64, 'Selvam P.', false)
  ];

  // Historical incidents with similar signatures (used by AI investigation evidence)
  const similarCases = [
    { id: 'INC-2026-0081', trId: 'TR-003', signature: 'High oil temperature + low oil level under overload', outcome: 'Oil top-up; load reduced. No outage.', match: 'Same asset, same pattern' },
    { id: 'INC-2026-0087', trId: 'TR-015', signature: 'Oil loss through failed gasket → overheating', outcome: 'Gasket replaced, oil topped up', match: 'Similar oil-loss mechanism' },
    { id: 'INC-2026-0042', trId: 'TR-007', signature: 'Evening-peak overload trip', outcome: 'Load balanced across LT feeders', match: 'Similar overload profile' }
  ];

  // Simulated monthly analytics (pilot area, last 6 months)
  const analytics = {
    months: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
    outages: [3, 2, 1, 2, 3, 2],
    avgRestorationMin: [188, 142, 96, 205, 131, 174],
    slaCompliance: [67, 100, 100, 50, 100, 50],
    faultCategories: { 'Overload': 7, 'Oil loss / leak': 4, 'Bushing failure': 3, 'HT fuse / surge': 4, 'Insulation fault': 2, 'LT network fault': 6 },
    outagesByLocation: { 'TR-007': 3, 'TR-012': 1, 'TR-005': 1, 'TR-010': 1, 'TR-015': 2, 'TR-014': 1, 'TR-003': 1, 'TR-009': 1 },
    repeatFailures: { 'TR-007': 3, 'TR-015': 2, 'TR-003': 2, 'TR-012': 2, 'TR-014': 1 }
  };

  window.GRIDOPS_DATA.incidentHistory = history;
  window.GRIDOPS_DATA.similarCases = similarCases;
  window.GRIDOPS_DATA.analytics = analytics;
})();
