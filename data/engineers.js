/* FICTIONAL employee records for demonstration only. */
(function () {
  const G = window.GRIDOPS_GEO;
  const C = window.GRIDOPS_CONFIG.pilotArea.center;

  const shifts = {
    Morning: { name: 'Morning', start: 6, end: 14 },
    General: { name: 'General', start: 9, end: 18 },
    Evening: { name: 'Evening', start: 14, end: 22 },
    Night: { name: 'Night', start: 22, end: 6 }
  };

  const E = (o) => Object.assign({
    availability: 'Available', assignment: null, onLeave: false, pastIncidents: []
  }, o, { coords: G.offset(C, o.base[0], o.base[1]) });

  const engineers = [
    E({ id: 'EMP-4101', name: 'Bharath S.', alias: 'Engineer B', role: 'Assistant Engineer', experience: 9, qualification: 'B.E. Electrical & Electronics',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Oil Testing', 'LT Network'],
        safety: { level: 'PTW Authorized', validTill: '2027-03-31' }, shift: 'General', zone: 'Thillai Nagar section', relevantCases: 18, base: [1600, 1300],
        pastIncidents: ['INC-2026-0087 · TR oil leak · Resolved', 'INC-2026-0061 · LV bushing flashover · Resolved', 'INC-2025-0412 · Overload trip · Resolved'] }),
    E({ id: 'EMP-4102', name: 'Anitha R.', alias: 'Engineer A', role: 'Junior Engineer', experience: 6, qualification: 'Diploma in EEE',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'LT Network'],
        safety: { level: 'PTW Authorized', validTill: '2027-01-15' }, shift: 'Morning', zone: 'Thillai Nagar section', relevantCases: 11, base: [900, 700],
        pastIncidents: ['INC-2026-0074 · Fuse failure · Resolved'] }),
    E({ id: 'EMP-4103', name: 'Manoj K.', role: 'Lineman', experience: 4, qualification: 'ITI Electrician',
        skills: ['LT Network', 'Fuse Replacement', 'Line Patrol'],
        safety: { level: 'Supervised work only', validTill: '2027-06-30' }, shift: 'General', zone: 'Thillai Nagar section', relevantCases: 3, base: [160, 260] }),
    E({ id: 'EMP-4104', name: 'Selvam P.', role: 'Junior Engineer', experience: 11, qualification: 'Diploma in EEE',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Oil Testing'],
        safety: { level: 'PTW Authorized', validTill: '2026-10-15' }, shift: 'General', zone: 'Mathigiri section', relevantCases: 22, base: [2400, -1800] }),
    E({ id: 'EMP-4105', name: 'Divya M.', role: 'Assistant Engineer', experience: 7, qualification: 'B.E. Electrical & Electronics',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Protection Relays'],
        safety: { level: 'PTW Authorized', validTill: '2027-02-28' }, shift: 'General', zone: 'Bagalur Road section', relevantCases: 14, base: [3200, 2600],
        availability: 'Assigned', assignment: 'INC-2026-0098 (other section)' }),
    E({ id: 'EMP-4106', name: 'Ramesh T.', role: 'Junior Engineer', experience: 5, qualification: 'Diploma in EEE',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Line Patrol'],
        safety: { level: 'PTW Authorized', validTill: '2027-04-30' }, shift: 'General', zone: 'Thillai Nagar section', relevantCases: 7, base: [-1400, 900] }),
    E({ id: 'EMP-4107', name: 'Karthik V.', role: 'Lineman', experience: 8, qualification: 'ITI Electrician',
        skills: ['LT Network', 'Fuse Replacement', 'Oil Handling'],
        safety: { level: 'PTW Authorized', validTill: '2027-05-31' }, shift: 'Evening', zone: 'Thillai Nagar section', relevantCases: 9, base: [1500, 1250] }),
    E({ id: 'EMP-4108', name: 'Senthil N.', role: 'Lineman', experience: 6, qualification: 'ITI Electrician',
        skills: ['LT Network', 'Oil Handling', 'Fuse Replacement'],
        safety: { level: 'PTW Authorized', validTill: '2027-03-31' }, shift: 'General', zone: 'Thillai Nagar section', relevantCases: 8, base: [1650, 1200] }),
    E({ id: 'EMP-4109', name: 'Lakshmi Narayanan G.', role: 'Senior Specialist — Transformer Testing', experience: 16, qualification: 'B.E. EEE; transformer testing certification',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Insulation Resistance Testing', 'Transformer Dry-out', 'Protection Relays'],
        safety: { level: 'PTW Authorized', validTill: '2027-08-31' }, shift: 'General', zone: 'Hosur division specialist pool', specialist: true, relevantCases: 41, base: [-5600, 4900],
        pastIncidents: ['INC-2026-0052 · Winding IR low · Resolved', 'INC-2025-0377 · Dry-out after moisture ingress · Resolved'] }),
    E({ id: 'EMP-4110', name: 'Priya S.', role: 'Junior Engineer', experience: 3, qualification: 'Diploma in EEE',
        skills: ['LT Network', 'Meter Diagnostics'],
        safety: { level: 'PTW Authorized', validTill: '2027-01-31' }, shift: 'Evening', zone: 'Thillai Nagar section', relevantCases: 2, base: [1200, 1500] }),
    E({ id: 'EMP-4111', name: 'Vignesh A.', role: 'Junior Engineer', experience: 4, qualification: 'Diploma in EEE',
        skills: ['Transformer Fault Diagnosis', 'LT Network'],
        safety: { level: 'PTW Authorized', validTill: '2027-02-28' }, shift: 'Evening', zone: 'Mathigiri section', relevantCases: 5, base: [2600, -2100] }),
    E({ id: 'EMP-4112', name: 'Gopal R.', role: 'Lineman', experience: 12, qualification: 'ITI Electrician',
        skills: ['LT Network', 'Fuse Replacement', 'Oil Handling'],
        safety: { level: 'PTW Authorized', validTill: '2027-07-31' }, shift: 'Night', zone: 'Thillai Nagar section', relevantCases: 15, base: [1550, 1350] }),
    E({ id: 'EMP-4113', name: 'Meena K.', role: 'Assistant Engineer', experience: 10, qualification: 'B.E. Electrical & Electronics',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair', 'Protection Relays'],
        safety: { level: 'PTW Authorized', validTill: '2027-04-30' }, shift: 'Evening', zone: 'Bagalur Road section', relevantCases: 16, base: [3000, 2400] }),
    E({ id: 'EMP-4114', name: 'Arjun D.', role: 'Junior Engineer', experience: 6, qualification: 'Diploma in EEE',
        skills: ['Transformer Fault Diagnosis', 'Transformer Repair'],
        safety: { level: 'PTW Authorized', validTill: '2027-02-28' }, shift: 'General', zone: 'Thillai Nagar section', relevantCases: 9, base: [1700, 1400],
        onLeave: true, availability: 'On Leave' })
  ];

  window.GRIDOPS_DATA.shifts = shifts;
  window.GRIDOPS_DATA.engineers = engineers;
  window.GRIDOPS_DATA.sectionOffice = { name: 'Thillai Nagar Section Office (simulated)', coords: G.offset(C, 1600, 1300) };
})();
