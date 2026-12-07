/* GridOps AI — deterministic incident simulation.
 * The script is a fixed list of steps keyed to simulated time. Each step calls the same
 * domain actions an operator can call by hand, so manual actions and the demo stay in sync.
 * Approval steps ("gates") pause the demo until a supervisor approves in the UI.
 */
(function () {
  const GO = window.GridOps;
  const CFG = window.GRIDOPS_CONFIG;
  const INC = 'INC-2026-001';
  const T = (s) => { const p = s.split(':').map(Number); return p[0] * 3600 + p[1] * 60 + (p[2] || 0); };

  const STAGES = ['Healthy grid', 'Anomaly detected', 'Transformer failure', 'AI investigation', 'Field diagnosis',
    'Inventory search', 'Workforce assignment', 'Repair execution', 'SLA risk', 'Restoration'];

  function focus(id, open) { if (GO.onSimEvent) GO.onSimEvent('focus', { id, open }); }

  function buildScript() {
    const A = GO.A, sel = GO.sel;
    const W = GO.consts.WO_STATES;
    const steps = [];
    const add = (at, stage, label, run, gate) => steps.push({ at, stage, label, run, gate: gate || null });
    const ref = { type: 'incident', id: INC };

    function tryWO(target) {
      const wo = sel.woForIncident(INC); if (!wo) return;
      let guard = 0;
      while (W.indexOf(wo.state) < W.indexOf(target) && guard++ < 14) {
        let next = W[W.indexOf(wo.state) + 1];
        if (wo.state === 'Inspection' && target !== 'Awaiting Parts' && A.partsOnSite(INC)) next = 'Repair In Progress';
        const r = A.transitionWO(wo.id, next, 'Simulation');
        if (!r.ok) { A.log('SYSTEM', r.msg, ref, 'Rejected'); break; }
      }
    }
    function tryRsv(partNo, target) {
      const r = GO.S.reservations.find(x => x.incidentId === INC && x.partNo === partNo && x.status !== 'Cancelled'); if (!r) return;
      const flow = r.local ? ['Reserved', 'Dispatched', 'Received', 'Installed'] : GO.consts.RSV_FLOW;
      if (flow.indexOf(target) < 0) return;
      let guard = 0;
      while (flow.indexOf(r.status) < flow.indexOf(target) && guard++ < 6) {
        const res = A.advanceReservation(r.id, flow[flow.indexOf(r.status) + 1]);
        if (!res.ok) break;
      }
    }

    // Stage 1 — healthy grid
    add(T('10:15:00'), 1, 'Pilot area nominal — 20 simulated transformers monitored', () => {
      A.log('SYSTEM', 'Demo simulation started — 20 simulated transformers monitored', null, 'Info');
      A.agent('monitoring', { status: 'Running', calls: 1, input: 'Telemetry stream (sim)', output: 'Monitoring 20 transformers in the demo area' });
    });
    add(T('10:18:00'), 1, 'Telemetry within demo thresholds', () => {
      A.setTelemetry('TR-003', { load: 92, oilTemp: 82, windingTemp: 95, oilLevel: 35 });
    });
    // Stage 2 — anomaly
    add(T('10:21:00'), 2, 'Load rising on TR-003', () => {
      A.setTelemetry('TR-003', { load: 99, oilTemp: 88, windingTemp: 103, oilLevel: 33 });
      A.log('WARNING', 'TR-003 load at 99% of rating and rising', { type: 'transformer', id: 'TR-003' }, 'Open');
    });
    add(T('10:24:00'), 2, 'TR-003 changes to warning', () => {
      A.setTelemetry('TR-003', { load: 106, oilTemp: 95, windingTemp: 110, oilLevel: 31 });
      A.setStatus('TR-003', 'warning');
      A.log('WARNING', 'TR-003 oil temperature above demo warning threshold', { type: 'transformer', id: 'TR-003' }, 'Open');
      focus('TR-003', false);
    });
    add(T('10:27:30'), 2, 'Low oil-level alarm', () => {
      A.setTelemetry('TR-003', { load: 112, oilTemp: 102, windingTemp: 119, oilLevel: 26 });
      A.log('WARNING', 'TR-003 oil level below minimum mark', { type: 'transformer', id: 'TR-003' }, 'Open');
    });
    // Stage 3 — failure
    add(T('10:30:02'), 3, 'TR-003 tripped — outage', () => {
      A.setTelemetry('TR-003', { load: 115, oilTemp: 108, windingTemp: 125, oilLevel: 22, voltage: 0, protection: 'Trip detected', loadNote: 'Last value before trip' });
      A.setStatus('TR-003', 'critical');
      A.createIncident();
      A.log('CRITICAL', 'Transformer TR-003 fault detected — protection trip, 150 consumers without supply', ref, 'Open');
      A.agent('monitoring', { output: 'Anomaly escalated to trip on TR-003' });
      focus('TR-003', true);
    });
    add(T('10:30:05'), 3, 'Incident INC-2026-001 created', () => {
      A.log('SYSTEM', 'Incident INC-2026-001 created', ref, 'Created');
      A.agent('orchestrator', { status: 'Running', incident: INC, calls: 2, durationMs: 300, input: 'Protection trip event on TR-003', output: 'Dispatched Fault Diagnosis, Maintenance History, Asset & Impact and Customer Communication agents' });
    });
    // Stage 4 — AI investigation
    add(T('10:30:08'), 4, 'Fault Diagnosis Agent started', () => {
      A.investigation(2);
      A.agent('fault', { status: 'Running', incident: INC, calls: 3, input: '24 h telemetry and protection events for TR-003' });
      A.log('AI', 'Root cause investigation started', ref, 'Running');
    });
    add(T('10:30:12'), 4, 'Maintenance history retrieved', () => {
      A.investigation(3);
      A.agent('maintenance', { status: 'Completed', incident: INC, calls: 1, durationMs: 3400, input: 'Asset TR-003', output: '5 records. Indicator replaced 12 Jun 2026 with a reused gasket; low-oil warning on 20 Oct 2026.', evidence: ['MNT-1003', 'MNT-1004', 'MNT-1005'] });
      A.log('AI', 'Maintenance history retrieved — low-oil warning recorded on 20 Oct', ref, 'Done');
    });
    add(T('10:30:14'), 4, 'Impact assessed', () => {
      A.investigation(4);
      A.agent('impact', { status: 'Completed', incident: INC, calls: 2, durationMs: 1900, input: 'TR-003 network position', output: 'Feeder TN-F1 · pillars DP-03-A/B/C · 150 consumers affected', evidence: ['GIS topology (simulated)', 'Consumer index (simulated)'] });
      A.log('AI', 'Impact assessed — 150 consumers on 3 distribution pillars', ref, 'Done');
    });
    add(T('10:30:16'), 4, 'Incident correlation completed', () => {
      A.investigation(5);
      A.agent('fault', { calls: 2 });
      A.log('AI', 'Incident correlation completed — 3 similar historical cases', ref, 'Done');
    });
    add(T('10:30:20'), 4, 'Investigation report generated', () => {
      A.investigation(6);
      A.agent('fault', { status: 'Completed', durationMs: 12000, output: 'Possible causes: sustained overloading, low oil level, cooling problem. Root cause not confirmed — authorized field inspection recommended.', evidence: ['Load above 100% for 9 min before trip', 'Oil 108 °C / winding 125 °C at trip', 'Oil level 22% of gauge (min 30%)', 'INC-2026-0081: same asset, same pattern'] });
      A.agent('orchestrator', { output: 'Investigation complete — awaiting field inspection' });
      A.log('AI', 'Investigation report generated — field inspection recommended', ref, 'Done');
      if (GO.onSimEvent) GO.onSimEvent('investigation-done');
    });
    add(T('10:33:00'), 4, 'Complaints arriving and being linked', () => A.ingestComplaints(1));
    // Stage 5 — field diagnosis
    add(T('10:36:00'), 5, 'First-response inspection dispatched', () => {
      A.startInspection('EMP-4106');
      A.log('FIELD', 'Authorized first-response inspection requested — Ramesh T. (JE, PTW authorized)', { type: 'engineer', id: 'EMP-4106', incident: INC }, 'Dispatched');
    });
    add(T('10:38:00'), 5, 'More complaints linked', () => A.ingestComplaints(2));
    add(T('10:45:00'), 5, 'Complaints correlated, update drafted', () => {
      A.ingestComplaints(3);
      A.agent('comms', { status: 'Completed', output: '52 complaints linked to INC-2026-001; 1 unrelated complaint kept separate. Consumer update drafted (not sent).' });
    });
    add(T('10:52:00'), 5, 'Field inspection findings', () => {
      A.log('FIELD', 'Inspection: oil seepage at indicator flange; indicator float damaged; oil below minimum; bushings intact', ref, 'Observed');
    });
    add(T('10:58:00'), 5, 'Fault confirmed in the field', () => A.confirmDiagnosis('Ramesh T. (JE, PTW authorized)'));
    // Stage 6 — inventory
    add(T('11:00:00'), 6, 'Searching spare parts', () => {
      A.agent('inventory', { status: 'Running', incident: INC, calls: 4, input: 'OLI-250-A ×1, GK-200 ×1, TO-IEC-50 ×2', output: 'OLI-250-A: 0 at Station A (responsible store), 4 at Station B, 2 at Station C, 7 at Station D' });
      A.log('INVENTORY', 'OLI-250-A out of stock at Station A — compatible stock found at Station B', { type: 'part', id: 'OLI-250-A', incident: INC }, 'Searching');
      if (GO.onSimEvent) GO.onSimEvent('part', 'OLI-250-A');
    });
    add(T('11:02:00'), 6, 'Spare parts reserved', () => {
      [['OLI-250-A', 'ST-B', 1], ['GK-200', 'ST-A', 1], ['TO-IEC-50', 'ST-A', 2]].forEach(([p, s, q]) => {
        if (!GO.S.reservations.some(r => r.incidentId === INC && r.partNo === p && r.status !== 'Cancelled')) A.reserve(s, p, q, INC);
      });
      A.agent('inventory', { status: 'Completed', durationMs: 2600, output: 'Reserved OLI-250-A ×1 at Station B; GK-200 ×1 and TO-IEC-50 ×2 at Station A' });
    });
    add(T('11:03:00'), 6, 'Stock transfer requested', () => {
      tryRsv('OLI-250-A', 'Transfer Requested');
      A.agent('logistics', { status: 'Running', incident: INC, calls: 2, input: 'Station B → TR-003 site', output: 'Transfer requested; about 25 min after dispatch' });
    });
    // Stage 7 — workforce
    add(T('11:04:00'), 7, 'Repair crew recommended', () => {
      const rec = sel.recommend('lead');
      if (!rec.eligible.length) { A.log('WORKFORCE', 'No qualified engineer available for the repair', ref, 'Error'); return; }
      A.agent('workforce', { status: 'Running', incident: INC, calls: 3, output: 'Eligible: ' + rec.eligible.map(r => r.e.name).join(', ') + ' · Excluded: ' + rec.excluded.length });
      A.log('WORKFORCE', 'Repair crew recommended — ' + rec.eligible[0].e.name + ' (lead)', { type: 'engineer', id: rec.eligible[0].e.id, incident: INC }, 'Recommended');
    });
    add(T('11:06:00'), 7, 'Work order awaiting supervisor approval', () => {
      const wo = sel.woForIncident(INC);
      if (wo && wo.approvals.assignment) return;
      if (sel.pendingApprovals().some(a => a.type === 'assignment' && a.incidentId === INC)) return;
      const lead = sel.recommend('lead').eligible[0]; if (!lead) return;
      const sup = sel.recommend('support', { exclude: [lead.e.id] }).eligible[0];
      A.requestAssignment(INC, lead.e.id, sup ? [sup.e.id] : []);
    }, 'assignment');
    // Stage 8 — repair execution
    add(T('11:10:00'), 8, 'Crew accepted the work order', () => { tryWO('Accepted'); A.agent('workforce', { status: 'Completed' }); });
    add(T('11:12:00'), 8, 'Crew en route', () => tryWO('En Route'));
    add(T('11:21:00'), 8, 'Spare parts dispatched', () => { tryRsv('OLI-250-A', 'Dispatched'); tryRsv('GK-200', 'Dispatched'); tryRsv('TO-IEC-50', 'Dispatched'); });
    add(T('11:30:00'), 8, 'Crew arrived on site', () => { tryWO('Arrived'); tryRsv('GK-200', 'Received'); tryRsv('TO-IEC-50', 'Received'); });
    add(T('11:32:00'), 8, 'Safety clearance requested', () => tryWO('Safety Clearance'), 'safety');
    add(T('11:40:00'), 8, 'Inspection under permit', () => tryWO('Inspection'));
    add(T('11:44:00'), 8, 'Waiting for the oil-level indicator', () => { if (!A.partsOnSite(INC)) tryWO('Awaiting Parts'); });
    add(T('11:47:00'), 8, 'Spare part received on site', () => { tryRsv('OLI-250-A', 'Received'); A.agent('logistics', { status: 'Completed', durationMs: 1500 }); });
    add(T('11:50:00'), 8, 'Repair started', () => tryWO('Repair In Progress'));
    // Stage 9 — SLA risk & escalation
    const failAt = T('10:30:02');
    const escAt = Math.max(T('12:21:00'), failAt + CFG.sla.escalationThresholdSec);
    const R = (m) => escAt + m * 60;
    add(T('12:20:00'), 9, 'Blocker reported by crew', () => {
      A.setBlocker(INC, 'Winding insulation resistance below demo acceptance value — specialist testing needed');
      A.agent('monitoring', { output: 'Progress behind plan; SLA at risk' });
      A.log('SLA', 'INC-2026-001 SLA at risk', ref, 'At Risk');
    });
    add(escAt, 9, 'Escalation — specialist requested', () => {
      if (!GO.S.escalations.some(e => e.incidentId === INC)) A.triggerEscalation(INC, 'Repair completion delayed.');
    }, 'specialist');
    add(R(30), 9, 'Specialist arrived on site', () => {
      const wo = sel.woForIncident(INC);
      const id = wo.crew.find(x => x === 'EMP-4109');
      if (id) { const e = sel.eng(id); e.move = null; e.pos = window.GRIDOPS_GEO.offset(sel.tr('TR-003').coords, 25, -15); }
      A.log('FIELD', 'Specialist on site — insulation resistance and polarization tests started', ref, 'Testing');
    });
    add(R(52), 9, 'Blocker cleared', () => A.clearBlocker(INC, 'IR values acceptable after hot-oil circulation (demo) — repair resumed'));
    add(R(64), 9, 'Repair completed by crew', () => A.completeRepair(INC));
    // Stage 10 — restoration
    add(R(66), 10, 'Post-work safety checks; re-energization requested', () => { A.safetyRestore(INC); tryWO('Testing'); }, 'restoration');
    add(R(70), 10, 'Partial restoration — 145 / 150 meters', () => A.log('AI', 'Restoration Verification Agent: 145 / 150 meters restored — review required', ref, 'Partial'));
    add(R(73), 10, 'Investigating possible downstream outage', () => A.investigateDownstream(INC));
    add(R(82), 10, 'Downstream fault found at DP-03-B', () => { const i = sel.inc(INC); if (i.restoration.downstream === 'investigating') A.downstreamFound(INC); });
    add(R(94), 10, 'LT fuse replaced — all meters restored', () => { const i = sel.inc(INC); if (i.restoration.downstream === 'found') A.fixDownstream(INC); });
    add(R(97), 10, 'Restoration verified — TR-003 healthy', () => { tryWO('Restoration Verified'); focus('TR-003', false); });
    add(R(100), 10, 'Incident closed', () => { tryWO('Closed'); A.log('SYSTEM', 'INC-2026-001 closed — incident report available', ref, 'Closed'); });

    steps.sort((a, b) => a.at - b.at);
    return steps;
  }

  const Sim = GO.Sim = {
    STAGES, script: [], timer: null, anim: null,
    st() { return GO.S.sim; },
    prepare() { const s = this.st(); if (!s.started) { this.script = buildScript(); s.started = true; } },
    start() {
      if (this.st().finished) this.reset();
      this.prepare();
      this.st().playing = true; GO.emit(); this.schedule();
    },
    pause() { this.st().playing = false; this.clear(); GO.emit(); },
    resume() { if (!this.st().started) return this.start(); this.st().playing = true; GO.emit(); this.schedule(); },
    clear() { clearTimeout(this.timer); clearInterval(this.anim); this.timer = null; this.anim = null; },
    reset() {
      const speed = this.st().speed;
      this.clear(); GO.resetDomain(); GO.S.sim.speed = speed; this.script = [];
      if (GO.onSimEvent) GO.onSimEvent('reset');
      GO.emit();
    },
    setSpeed(x) { this.st().speed = x; if (this.st().playing) this.schedule(); GO.emit(); },
    next() {
      const s = this.st();
      if (s.finished) return;
      this.prepare();
      if (s.gate) { if (GO.toast) GO.toast('Supervisor approval is required before the demo can continue.', 'warn'); return; }
      this.clear(); this.applyNext();
      if (s.playing) this.schedule();
    },
    schedule() {
      this.clear();
      const s = this.st();
      if (!s.playing || s.gate || s.finished) return;
      const step = this.script[s.index];
      if (!step) { this.finish(); return; }
      const delay = Math.max(300, CFG.sim.stepMs / s.speed);
      const from = GO.S.clock, to = Math.max(from, step.at), t0 = performance.now();
      this.anim = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / delay);
        GO.S.clock = Math.round(from + (to - from) * k);
        GO.emit('tick');
      }, 200);
      this.timer = setTimeout(() => { clearInterval(this.anim); this.applyNext(); this.schedule(); }, delay);
    },
    applyNext() {
      const s = this.st();
      const step = this.script[s.index];
      if (!step) { this.finish(); return; }
      GO.S.clock = Math.max(GO.S.clock, step.at);
      s.index++; s.stage = step.stage; s.label = step.label;
      try { step.run(); } catch (e) { console.error(e); GO.A.log('SYSTEM', 'Simulation step failed: ' + step.label, null, 'Error'); }
      if (step.gate && !GO.A.isApproved(step.gate, INC)) s.gate = step.gate;
      if (s.index >= this.script.length && !s.gate) this.finish();
      GO.emit();
    },
    finish() {
      const s = this.st(); s.finished = true; s.playing = false; this.clear(); s.label = 'Demo complete';
      GO.emit(); if (GO.onSimEvent) GO.onSimEvent('finished');
    },
    onApproved(type) {
      const s = this.st();
      if (s.gate === type) { s.gate = null; if (s.playing) setTimeout(() => this.schedule(), 0); }
    },
    progress() { const s = this.st(); return this.script.length ? s.index / this.script.length : 0; }
  };
})();
