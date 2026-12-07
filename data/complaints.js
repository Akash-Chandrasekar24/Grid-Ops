/* SIMULATED consumer complaints. Consumer IDs are fictional. */
(function () {
  const channels = ['Phone / IVRS', 'WhatsApp', 'Web portal', 'Email', 'Social media'];

  // Older, already-resolved complaints in the demo area
  const historic = [
    ['CMP-2026-0981', 'CN-07-1182', 'Phone / IVRS', 'TR-007', 'INC-2026-0093', 'No supply', '2026-09-17 20:11'],
    ['CMP-2026-0982', 'CN-07-1190', 'WhatsApp', 'TR-007', 'INC-2026-0093', 'No supply', '2026-09-17 20:14'],
    ['CMP-2026-0990', 'CN-14-0402', 'Phone / IVRS', 'TR-014', 'INC-2026-0096', 'No supply', '2026-10-06 06:52'],
    ['CMP-2026-0991', 'CN-14-0417', 'Social media', 'TR-014', 'INC-2026-0096', 'Sparking reported', '2026-10-06 06:55'],
    ['CMP-2026-1004', 'CN-12-0810', 'Web portal', 'TR-012', null, 'Low voltage', '2026-10-21 19:30'],
    ['CMP-2026-1011', 'CN-05-0233', 'Email', 'TR-005', null, 'Billing query (not outage)', '2026-10-25 11:02'],
    ['CMP-2026-1019', 'CN-09-0344', 'Phone / IVRS', 'TR-009', null, 'Voltage fluctuation', '2026-10-30 18:40']
  ].map(r => ({ id: r[0], consumerId: r[1], channel: r[2], trId: r[3], incidentId: r[4], type: r[5], createdLabel: r[6], location: 'Thillai Nagar, Hosur (demo area)', status: 'Resolved', historic: true }));

  // Deterministic generator for the 52 complaints raised during the TR-003 outage
  const outageChannels = [].concat(
    Array(21).fill('Phone / IVRS'), Array(13).fill('WhatsApp'), Array(7).fill('Web portal'), Array(3).fill('Email'), Array(8).fill('Social media'));
  // interleave channels deterministically
  const order = [];
  for (let i = 0; i < 52; i++) order.push(outageChannels[(i * 17) % 52]);

  const streets = ['1st Cross', '2nd Cross', '3rd Cross', 'Main Road', 'Temple Street', '4th Cross'];
  const startSec = 10 * 3600 + 31 * 60; // 10:31:00
  const outage = order.map((ch, i) => {
    const pillar = (i % 11 === 4 && i < 50) ? 'DP-03-B' : (i % 2 ? 'DP-03-A' : 'DP-03-C');
    return {
      id: 'CMP-2026-' + (1101 + i),
      consumerId: 'CN-03-' + String(1000 + ((i * 37) % 150)).padStart(4, '0'),
      channel: ch,
      trId: 'TR-003',
      pillar,
      location: 'Thillai Nagar ' + streets[i % streets.length] + ' (demo)',
      type: i === 9 ? 'Sparking / smell near transformer' : (i % 13 === 7 ? 'Low voltage before outage' : 'No supply'),
      createdAt: startSec + Math.round(i * 26.5),
      batch: i < 12 ? 1 : (i < 34 ? 2 : 3),
      status: 'New'
    };
  });
  // Exactly 5 complaints come from DP-03-B consumers (the downstream fault)
  const bIdx = outage.map((c, i) => c.pillar === 'DP-03-B' ? i : -1).filter(i => i >= 0);
  bIdx.slice(5).forEach(i => { outage[i].pillar = 'DP-03-A'; });
  let need = 5 - Math.min(5, bIdx.length);
  for (let i = 51; need > 0 && i >= 0; i--) if (outage[i].pillar !== 'DP-03-B') { outage[i].pillar = 'DP-03-B'; need--; }

  // One unrelated complaint arriving during the outage (different transformer)
  const unrelated = { id: 'CMP-2026-1160', consumerId: 'CN-08-0612', channel: 'WhatsApp', trId: 'TR-008', pillar: null,
    location: 'Thillai Nagar Main Road (demo)', type: 'Voltage fluctuation', createdAt: 10 * 3600 + 41 * 60, batch: 2, status: 'New' };

  const messageTemplate = 'An electricity outage has been identified in your area. Our maintenance team is investigating the issue. Updates will be provided as they become available.';

  window.GRIDOPS_DATA.complaintChannels = channels;
  window.GRIDOPS_DATA.complaintsHistoric = historic;
  window.GRIDOPS_DATA.complaintsOutage = outage;
  window.GRIDOPS_DATA.complaintUnrelated = unrelated;
  window.GRIDOPS_DATA.messageTemplate = messageTemplate;
})();
