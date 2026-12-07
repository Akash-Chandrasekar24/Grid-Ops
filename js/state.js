/* GridOps AI — state store, selectors and domain actions.
 * Single source of truth: every view, the map and the simulation read from GridOps.S.
 */
(function () {
  const D = window.GRIDOPS_DATA;
  const CFG = window.GRIDOPS_CONFIG;
  const G = window.GRIDOPS_GEO;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const SIM_START = 10 * 3600 + 15 * 60; // 10:15:00 simulated
  const WO_STATES = ['Created', 'Awaiting Approval', 'Assigned', 'Accepted', 'En Route', 'Arrived', 'Safety Clearance',
    'Inspection', 'Awaiting Parts', 'Repair In Progress', 'Testing', 'Restoration Verified', 'Closed'];
  const RSV_FLOW = ['Reserved', 'Transfer Requested', 'Dispatched', 'Received', 'Installed'];

  const REQ = {
    lead: { label: 'Transformer Fault Diagnosis', skills: ['Transformer Fault Diagnosis', 'Transformer Repair'], minShiftH: 3 },
    support: { label: 'Oil handling (support)', skills: ['Oil Handling'], minShiftH: 3 },
    specialist: { label: 'Insulation testing & dry-out', skills: ['Insulation Resistance Testing', 'Transformer Dry-out'], minShiftH: 2 }
  };

  /* ---------- deterministic telemetry history ---------- */
  function seeded(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function buildHistory(tr, idx) {
    const r = seeded(idx * 7919 + 13);
    const h = { t: [], oilTemp: [], windingTemp: [], load: [], voltage: [], oilLevel: [] };
    const warn = tr.initialStatus === 'warning';
    const isTarget = tr.id === 'TR-003';
    for (let k = 96; k >= 1; k--) {
      const t = SIM_START - k * 900;
      const hour = ((t / 3600) % 24 + 24) % 24;
      const curve = 0.52 + 0.22 * Math.exp(-((hour - 8) ** 2) / 4) + 0.36 * Math.exp(-(((hour < 6 ? hour + 24 : hour) - 20) ** 2) / 5);
      let base = warn ? 1.2 : 1.0;
      if (isTarget) base = 1.06 + (96 - k) * 0.0012;
      const load = Math.min(112, curve * 80 * base + r() * 4);
      const oil = 33 + load * 0.5 + r() * 3 + (warn ? 4 : 0);
      const wdg = oil + 11 + load * 0.07 + r() * 2;
      const volt = 438 - load * 0.12 + (r() - 0.5) * 4;
      let lvl = warn ? 41 + r() * 2 : 58 + r() * 3;
      if (isTarget) lvl = 47 - (96 - k) * 0.1 + r();
      const offline = tr.initialStatus === 'offline' && k <= 18;
      h.t.push(t);
      h.oilTemp.push(offline ? null : +oil.toFixed(1));
      h.windingTemp.push(offline ? null : +wdg.toFixed(1));
      h.load.push(offline ? null : +load.toFixed(1));
      h.voltage.push(offline ? null : +volt.toFixed(0));
      h.oilLevel.push(offline ? null : +lvl.toFixed(1));
    }
    return h;
  }

  function buildAgents() {
    const list = [
      ['orchestrator', 'Main Orchestrator', 'Coordinates every agent for an incident and tracks overall progress.', ['incident_store.read', 'agent.dispatch']],
      ['fault', 'Fault Diagnosis Agent', 'Analyses telemetry and protection events and lists possible causes.', ['telemetry.query', 'protection_events.read', 'similar_incidents.search']],
      ['maintenance', 'Maintenance History Agent', 'Retrieves the asset’s service, inspection and replacement records.', ['maintenance_db.query']],
      ['impact', 'Asset & Impact Agent', 'Finds the feeder, consumer cluster and number of affected consumers.', ['gis.topology', 'consumer_index.lookup']],
      ['planning', 'Repair Planning Agent', 'Turns a confirmed diagnosis into repair steps, parts and required skills.', ['repair_catalog.lookup', 'work_order.draft']],
      ['inventory', 'Inventory Agent', 'Finds compatible spare parts across stores and reserves stock.', ['inventory.search', 'inventory.reserve']],
      ['workforce', 'Workforce Agent', 'Ranks engineers by safety authorization, skills, shift and availability.', ['hr_roster.query', 'skills_matrix.read', 'eta.estimate']],
      ['logistics', 'Logistics Agent', 'Plans spare-part transfers and crew movement.', ['transfer.request', 'route.estimate']],
      ['monitoring', 'Execution Monitoring Agent', 'Tracks work-order progress against the SLA target.', ['work_order.watch', 'sla.timer']],
      ['escalation', 'Escalation Agent', 'Detects delays, identifies blockers and recommends corrective actions.', ['sla.evaluate', 'work_order.read', 'approval.request']],
      ['comms', 'Customer Communication Agent', 'Links complaints to the incident and drafts consumer updates.', ['complaints.correlate', 'notify.preview']],
      ['restoration', 'Restoration Verification Agent', 'Checks meters, feeder status and open complaints before closure.', ['meter_events.read', 'scada.status', 'complaints.read']]
    ];
    const o = {};
    list.forEach(([id, name, purpose, tools]) => {
      o[id] = { id, name, purpose, tools, status: 'Idle', lastRun: null, incident: null, toolCalls: 0, durationMs: 0, input: '—', output: '—', evidence: [], error: null };
    });
    return o;
  }

  function initialDomain() {
    const transformers = D.transformers.map((t, i) => {
      const h = buildHistory(t, i);
      const L = h.t.length - 1;
      const online = t.sensorOnline;
      return Object.assign({}, clone(t), {
        status: t.initialStatus,
        history: h,
        telemetry: online ? {
          oilTemp: h.oilTemp[L], windingTemp: h.windingTemp[L], load: h.load[L], voltage: h.voltage[L], oilLevel: h.oilLevel[L],
          protection: 'Normal', online: true, updatedAt: SIM_START, loadNote: ''
        } : { oilTemp: null, windingTemp: null, load: null, voltage: null, oilLevel: null, protection: 'Unknown', online: false, updatedAt: SIM_START - 18 * 900, loadNote: '' },
        pendingVerification: false
      });
    });
    const stock = {};
    Object.keys(D.stock).forEach(st => {
      stock[st] = {};
      Object.keys(D.stock[st]).forEach(p => { stock[st][p] = { available: D.stock[st][p], reserved: 0 }; });
    });
    const engineers = clone(D.engineers).map(e => Object.assign(e, { move: null, pos: e.coords }));
    return {
      clock: SIM_START,
      sim: { index: 0, playing: false, started: false, finished: false, speed: 1, gate: null, stage: 0, label: 'Ready' },
      transformers,
      stock,
      reservations: [],
      engineers,
      incidents: clone(D.incidentHistory),
      workOrders: [
        { id: 'WO-2026-0139', incidentId: null, trId: 'TR-005', title: 'LV bushing follow-up inspection (planned)', planned: true, state: 'Assigned', crew: ['EMP-4110'], history: [{ state: 'Assigned', at: SIM_START - 7200, by: 'System' }], approvals: { assignment: true, safety: false, restoration: false } },
        { id: 'WO-2026-0140', incidentId: null, trId: 'TR-017', title: 'Telemetry modem replacement (planned)', planned: true, state: 'Awaiting Approval', crew: [], history: [{ state: 'Awaiting Approval', at: SIM_START - 5400, by: 'System' }], approvals: { assignment: false, safety: false, restoration: false } }
      ],
      maintenance: clone(D.maintenance),
      complaints: clone(D.complaintsHistoric),
      commLog: [],
      activity: [
        { id: 'A0', t: SIM_START - 1020, cat: 'SYSTEM', text: 'Shift handover completed — General shift on duty', ref: null, status: 'Info' },
        { id: 'A1', t: SIM_START - 660, cat: 'WARNING', text: 'TR-012 winding temperature near warning threshold', ref: { type: 'transformer', id: 'TR-012' }, status: 'Open' },
        { id: 'A2', t: SIM_START - 300, cat: 'SYSTEM', text: 'TR-017 telemetry not reporting since 05:45', ref: { type: 'transformer', id: 'TR-017' }, status: 'Open' }
      ],
      agents: buildAgents(),
      approvals: [],
      escalations: [],
      investigation: { status: 'idle', step: 0 },
      counters: { rsv: 1, act: 10, appr: 1 }
    };
  }

  /* ---------- store ---------- */
  const listeners = [];
  const GridOps = window.GridOps = window.GridOps || {};
  GridOps.consts = { SIM_START, WO_STATES, RSV_FLOW, REQ };
  GridOps.S = initialDomain();
  GridOps.ui = {
    view: 'dashboard', sel: null, mapFilter: null, ctxOpen: false, navOpen: false, feedFilter: 'ALL', feedCollapsed: false,
    incidentFilter: 'Active', incidentTab: 'summary', selIncident: null, component: 'oli', twinTr: 'TR-003',
    invSearch: '', invStation: 'ALL', invPart: 'OLI-250-A', wfShift: 'ALL', wfSkill: 'ALL', wfSearch: '',
    mntSearch: '', mntTr: 'ALL', mntType: 'ALL', mntEng: 'ALL', mntFrom: '', mntTo: '', mntTimelineTr: 'TR-003',
    cmpChannel: 'ALL', cmpStatus: 'ALL', notifyChannel: 'SMS', selAgent: null
  };
  GridOps.subscribe = (fn) => listeners.push(fn);
  let scheduled = false;
  GridOps.emit = (kind) => {
    if (kind === 'tick') { listeners.forEach(fn => fn('tick')); return; }
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; listeners.forEach(fn => fn('full')); });
  };
  GridOps.resetDomain = () => { GridOps.S = initialDomain(); GridOps.emit(); };

  /* ---------- helpers & selectors ---------- */
  const S = () => GridOps.S;
  const fmtClock = (sec) => {
    if (sec == null) return '—';
    sec = ((Math.round(sec) % 86400) + 86400) % 86400;
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
  };
  const fmtDur = (sec) => {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
  };
  const sel = {
    tr: (id) => S().transformers.find(t => t.id === id),
    eng: (id) => S().engineers.find(e => e.id === id),
    inc: (id) => S().incidents.find(i => i.id === id),
    wo: (id) => S().workOrders.find(w => w.id === id),
    woForIncident: (incId) => S().workOrders.find(w => w.incidentId === incId),
    part: (no) => D.parts.find(p => p.partNo === no),
    station: (id) => D.stations.find(s => s.id === id),
    liveIncident: () => S().incidents.find(i => !i.historic),
    activeIncidents: () => S().incidents.filter(i => !i.historic && !i.resolvedAt),
    onShift(e, clock) {
      const sh = D.shifts[e.shift]; const h = ((clock / 3600) % 24 + 24) % 24;
      return sh.start < sh.end ? (h >= sh.start && h < sh.end) : (h >= sh.start || h < sh.end);
    },
    shiftRemainingH(e, clock) {
      const sh = D.shifts[e.shift]; const h = ((clock / 3600) % 24 + 24) % 24;
      if (!this.onShift(e, clock)) return 0;
      let end = sh.end; if (sh.start > sh.end && h >= sh.start) end += 24;
      return end - h;
    },
    onDuty(e, clock) { return !e.onLeave && this.onShift(e, clock); },
    etaMin(e, target) { const km = G.distanceKm(e.pos || e.coords, target) * 1.3; return Math.round(5 + km / 25 * 60); },
    authValid(e) { return e.safety.level === 'PTW Authorized' && e.safety.validTill >= CFG.demoDate; },
    kpis() {
      const st = S(); const c = { total: st.transformers.length, healthy: 0, warning: 0, critical: 0, offline: 0 };
      st.transformers.forEach(t => { c[t.status]++; });
      const act = this.activeIncidents();
      c.activeOutages = act.filter(i => i.outage).length;
      c.affected = act.reduce((a, i) => a + Math.max(0, i.affected - (i.restoration ? i.restoration.metersRestored : 0)), 0);
      c.onDuty = st.engineers.filter(e => this.onDuty(e, st.clock)).length;
      c.openWOs = st.workOrders.filter(w => w.state !== 'Closed').length;
      return c;
    },
    incidentStatus(inc) {
      if (inc.historic || inc.resolvedAt) return 'Resolved';
      if (S().escalations.some(e => e.incidentId === inc.id && e.status !== 'Resolved' && e.status !== 'Acknowledged')) return 'Escalated';
      const wo = this.woForIncident(inc.id);
      if (!wo || ['Created', 'Awaiting Approval'].includes(wo.state)) return 'Investigating';
      if (wo.state === 'Awaiting Parts') return 'Awaiting Parts';
      if (['Repair In Progress', 'Testing'].includes(wo.state)) return 'Repair In Progress';
      if (wo.state === 'Restoration Verified') return 'Restoration Verified';
      return 'Field Response';
    },
    sla(inc) {
      const target = CFG.sla.targetSec;
      if (inc.historic) return { label: inc.slaMet ? 'Met' : 'Breached', elapsed: inc.durationMin * 60, target, pct: inc.durationMin * 60 / target };
      const end = inc.restoredAt || S().clock;
      const elapsed = end - inc.detectedAt; const pct = elapsed / target;
      let label = pct >= 1 ? 'Breached' : (pct >= CFG.sla.atRiskPct ? 'At Risk' : 'On Track');
      if (inc.restoredAt) label = pct >= 1 ? 'Breached' : 'Met';
      return { label, elapsed, target, pct };
    },
    openComplaints(incId) { return S().complaints.filter(c => c.incidentId === incId && c.status !== 'Resolved').length; },
    verification(inc) {
      const wo = this.woForIncident(inc.id); const tr = this.tr(inc.trId); const r = inc.restoration;
      const v = tr.telemetry.voltage; const T = D.thresholds.voltage;
      const open = this.openComplaints(inc.id);
      const checks = [
        { label: 'Engineer repair completed', ok: !!inc.repairComplete, value: inc.repairComplete ? 'Yes' : 'No' },
        { label: 'Safety checks completed', ok: !!(wo && wo.approvals.safety && inc.safetyRestored), value: (wo && wo.approvals.safety && inc.safetyRestored) ? 'Yes' : 'No' },
        { label: 'Restoration approved', ok: !!(wo && wo.approvals.restoration), value: (wo && wo.approvals.restoration) ? 'Yes' : 'No' },
        { label: 'Feeder status', ok: true, value: tr.feeder + ' energized' },
        { label: 'Transformer output', ok: v != null && v >= T.low && v <= T.high, value: v ? (v >= T.low && v <= T.high ? 'Normal (' + v + ' V)' : v + ' V') : 'No output' },
        { label: 'Affected smart meters restored', ok: r.metersRestored >= inc.affected, value: r.metersRestored + ' / ' + inc.affected },
        { label: 'Open consumer complaints', ok: open === 0, value: String(open) }
      ];
      const missing = checks.filter(c => !c.ok).map(c => c.label);
      let status = 'Not started';
      if (r.metersRestored > 0 && missing.length) status = 'Partial restoration — review required';
      else if (!missing.length) status = 'Verified — ready to close';
      else if (inc.repairComplete) status = 'Awaiting restoration';
      return { checks, missing, ok: missing.length === 0, status };
    },
    reservationsFor(incId) { return S().reservations.filter(r => r.incidentId === incId && r.status !== 'Cancelled'); },
    stockTotals(partNo) {
      let a = 0, r = 0; Object.values(S().stock).forEach(st => { if (st[partNo]) { a += st[partNo].available; r += st[partNo].reserved; } });
      return { available: a, reserved: r };
    },
    recommend(reqKey, opts = {}) {
      const req = REQ[reqKey]; const st = S(); const inc = this.liveIncident();
      const target = inc ? this.tr(inc.trId).coords : D.transformers[2].coords;
      const exclude = opts.exclude || [];
      const eligible = [], excluded = [];
      st.engineers.forEach(e => {
        if (exclude.includes(e.id)) return;
        const reasons = [];
        if (!this.authValid(e)) reasons.push(e.safety.level !== 'PTW Authorized' ? 'Safety authorization: ' + e.safety.level.toLowerCase() : 'Safety authorization expired ' + e.safety.validTill);
        const missing = req.skills.filter(s => !e.skills.includes(s));
        if (missing.length) reasons.push('Missing competency: ' + missing.join(', '));
        if (e.specialist && reqKey !== 'specialist') reasons.push('Division specialist — assigned only through escalation');
        if (e.onLeave) reasons.push('On leave');
        else if (!this.onShift(e, st.clock)) reasons.push('Off shift (' + e.shift + ' ' + D.shifts[e.shift].start + ':00–' + D.shifts[e.shift].end + ':00)');
        else if (this.shiftRemainingH(e, st.clock) < req.minShiftH) reasons.push('Shift ends ' + D.shifts[e.shift].end + ':00 — less than ' + req.minShiftH + ' h left for the job');
        if (e.availability !== 'Available' && !e.onLeave) reasons.push('Not available: ' + (e.assignment || e.availability));
        const eta = this.etaMin(e, target);
        const row = { e, eta, reasons };
        (reasons.length ? excluded : eligible).push(row);
      });
      eligible.sort((a, b) => (b.e.experience - a.e.experience) || (b.e.relevantCases - a.e.relevantCases) || (a.eta - b.eta));
      const nearest = st.engineers.filter(e => !e.onLeave && this.onShift(e, st.clock)).map(e => ({ e, eta: this.etaMin(e, target) })).sort((a, b) => a.eta - b.eta)[0];
      return { req, eligible, excluded, nearest };
    },
    pendingApprovals() { return S().approvals.filter(a => a.status === 'Pending'); }
  };

  /* ---------- actions ---------- */
  const ok = (msg) => ({ ok: true, msg });
  const err = (msg) => ({ ok: false, msg });

  function log(cat, text, ref, status) {
    const st = S();
    st.activity.unshift({ id: 'A' + (st.counters.act++), t: st.clock, cat, text, ref: ref || null, status: status || 'Info' });
    if (st.activity.length > 300) st.activity.pop();
    const inc = sel.liveIncident();
    if (inc && ref && (ref.id === inc.id || ref.id === inc.trId || ref.incident === inc.id)) inc.timeline.push({ t: st.clock, cat, text });
  }

  function agent(id, patch) {
    const a = S().agents[id]; if (!a) return;
    Object.assign(a, patch);
    if (patch.status) a.lastRun = S().clock;
    if (patch.calls) { a.toolCalls += patch.calls; delete a.calls; }
  }

  const A = {
    log, agent,

    setTelemetry(trId, vals, push = true) {
      const t = sel.tr(trId); Object.assign(t.telemetry, vals, { updatedAt: S().clock });
      if (push && t.telemetry.online) {
        const h = t.history; h.t.push(S().clock);
        ['oilTemp', 'windingTemp', 'load', 'voltage', 'oilLevel'].forEach(k => h[k].push(t.telemetry[k]));
      }
    },
    setStatus(trId, status) { sel.tr(trId).status = status; },

    createIncident() {
      if (sel.liveIncident()) return err('A live incident already exists.');
      const tr = sel.tr('TR-003'); const st = S();
      st.incidents.unshift({
        id: 'INC-2026-001', trId: 'TR-003', location: tr.location, outage: true,
        type: 'Transformer trip — overheating with low oil', severity: 'Critical', detectedAt: st.clock, affected: tr.consumers,
        assigned: [], diagnosis: { status: 'Hypothesis', finding: null, by: null, at: null }, requirements: [],
        blocker: null, repairComplete: false, safetyRestored: false, restoredAt: null, resolvedAt: null,
        restoration: { metersRestored: 0, downstream: 'none', downstreamFinding: null },
        timeline: [], report: null
      });
      return ok('Incident INC-2026-001 created');
    },

    investigation(step) {
      const st = S(); st.investigation.step = Math.max(st.investigation.step, step);
      st.investigation.status = step >= 6 ? 'complete' : 'running';
    },

    startInspection(engId) {
      const e = sel.eng(engId); e.availability = 'Assigned'; e.assignment = 'INC-2026-001 (first-response inspection)';
    },
    confirmDiagnosis(by) {
      const inc = sel.liveIncident(); if (!inc) return err('No live incident.');
      if (inc.diagnosis.status === 'Confirmed') return ok('Diagnosis already confirmed');
      inc.diagnosis = {
        status: 'Confirmed', by, at: S().clock,
        finding: 'Oil loss through the failed oil-level-indicator flange gasket, combined with sustained overload, led to overheating and a protection trip. Indicator float damaged.'
      };
      inc.requirements = [
        { partNo: 'OLI-250-A', qty: 1, why: 'Replace damaged oil-level indicator' },
        { partNo: 'GK-200', qty: 1, why: 'Replace failed flange gasket' },
        { partNo: 'TO-IEC-50', qty: 2, why: 'Top up transformer oil' }
      ];
      inc.repairSkills = REQ.lead.skills.slice();
      const e = sel.eng('EMP-4106'); if (e && e.assignment && e.assignment.startsWith('INC-2026-001')) { e.availability = 'Available'; e.assignment = null; }
      agent('planning', { status: 'Completed', incident: inc.id, calls: 2, durationMs: 2140, input: 'Confirmed field diagnosis for TR-003', output: 'Repair plan: replace OLI-250-A and GK-200, top up 100 L oil, IR test before re-energization. Skills: ' + REQ.lead.skills.join(', '), evidence: ['Field inspection report (Ramesh T.)', 'Repair catalogue entry RC-OIL-07 (sim)'] });
      log('FIELD', 'Fault confirmed by authorized inspection — repair requirements defined', { type: 'incident', id: inc.id }, 'Confirmed');
      return ok('Diagnosis confirmed');
    },

    /* inventory */
    reserve(stationId, partNo, qty, incidentId) {
      const st = S(); qty = qty || 1;
      const inc = sel.inc(incidentId);
      if (!inc) return err('Select an incident before reserving parts.');
      if (inc.diagnosis.status !== 'Confirmed') return err('Repair requirements are not confirmed yet. Confirm the field diagnosis first.');
      const dup = st.reservations.find(r => r.incidentId === incidentId && r.partNo === partNo && r.status !== 'Cancelled');
      if (dup) return err('Reservation conflict: ' + partNo + ' is already reserved for ' + incidentId + ' (' + dup.id + ' at ' + sel.station(dup.stationId).short + ').');
      const s = st.stock[stationId] && st.stock[stationId][partNo];
      if (!s || s.available < qty) return err('No matching inventory: ' + partNo + ' has ' + (s ? s.available : 0) + ' available at ' + sel.station(stationId).short + '.');
      s.available -= qty; s.reserved += qty;
      const id = 'RSV-' + String(st.counters.rsv++).padStart(3, '0');
      st.reservations.push({ id, partNo, qty, stationId, incidentId, status: 'Reserved', local: stationId === 'ST-A', history: [{ status: 'Reserved', at: st.clock }] });
      log('INVENTORY', partNo + ' × ' + qty + ' reserved at ' + sel.station(stationId).short + ' (' + id + ')', { type: 'part', id: partNo, incident: incidentId }, 'Reserved');
      return ok(partNo + ' reserved at ' + sel.station(stationId).short);
    },
    advanceReservation(rsvId, target) {
      const r = S().reservations.find(x => x.id === rsvId); if (!r) return err('Reservation not found.');
      const flow = r.local ? ['Reserved', 'Dispatched', 'Received', 'Installed'] : RSV_FLOW;
      const i = flow.indexOf(r.status);
      if (flow[i + 1] !== target) return err('Cannot mark ' + rsvId + ' as ' + target + ' — next allowed step is ' + (flow[i + 1] || 'none') + '.');
      if (target === 'Installed') {
        const wo = sel.woForIncident(r.incidentId);
        if (!wo || WO_STATES.indexOf(wo.state) < WO_STATES.indexOf('Repair In Progress')) return err('Parts can only be marked installed once repair is in progress.');
        const s = S().stock[r.stationId][r.partNo]; s.reserved -= r.qty; // consumed
      }
      r.status = target; r.history.push({ status: target, at: S().clock });
      const verb = { 'Transfer Requested': 'transfer requested', Dispatched: 'dispatched', Received: 'received on site', Installed: 'installed — stock updated' }[target];
      log('INVENTORY', r.partNo + ' ' + verb + ' (' + r.id + ')', { type: 'part', id: r.partNo, incident: r.incidentId }, target);
      return ok(r.partNo + ' ' + verb);
    },
    cancelReservation(rsvId) {
      const r = S().reservations.find(x => x.id === rsvId);
      if (!r || r.status !== 'Reserved') return err('Only reservations that have not moved yet can be cancelled.');
      const s = S().stock[r.stationId][r.partNo]; s.available += r.qty; s.reserved -= r.qty; r.status = 'Cancelled';
      log('INVENTORY', 'Reservation ' + r.id + ' cancelled', { type: 'part', id: r.partNo }, 'Cancelled');
      return ok('Reservation cancelled');
    },
    partsOnSite(incId) {
      const req = (sel.inc(incId).requirements || []);
      return req.every(q => S().reservations.some(r => r.incidentId === incId && r.partNo === q.partNo && ['Received', 'Installed'].includes(r.status)));
    },

    /* approvals */
    requestApproval(type, incidentId, title, detail, payload) {
      const st = S();
      const ex = st.approvals.find(a => a.type === type && a.incidentId === incidentId && a.status === 'Pending');
      if (ex) return ex;
      const a = { id: 'APR-' + String(st.counters.appr++).padStart(3, '0'), type, incidentId, title, detail, payload: payload || {}, requestedAt: st.clock, status: 'Pending' };
      st.approvals.push(a);
      log('APPROVAL', title + ' — awaiting supervisor approval', { type: 'incident', id: incidentId }, 'Pending');
      return a;
    },
    isApproved(type, incidentId) { return S().approvals.some(a => a.type === type && a.incidentId === incidentId && a.status === 'Approved'); },
    approve(id) {
      const a = S().approvals.find(x => x.id === id); if (!a || a.status !== 'Pending') return err('Approval not pending.');
      a.status = 'Approved'; a.decidedAt = S().clock; a.by = 'Supervisor (demo)';
      const inc = sel.inc(a.incidentId); const wo = sel.woForIncident(a.incidentId);
      if (a.type === 'assignment') {
        wo.approvals.assignment = true;
        wo.crew.forEach(eid => { const e = sel.eng(eid); e.availability = 'Assigned'; e.assignment = inc.id; });
        inc.assigned = wo.crew.slice();
        log('APPROVAL', 'Work order ' + wo.id + ' approved', { type: 'incident', id: inc.id }, 'Approved');
        A.transitionWO(wo.id, 'Assigned');
      } else if (a.type === 'safety') {
        wo.approvals.safety = true; wo.ptw = 'PTW-' + (2026000 + 311);
        log('APPROVAL', 'Permit-to-work ' + wo.ptw + ' issued — isolation and earthing confirmed', { type: 'incident', id: inc.id }, 'Approved');
      } else if (a.type === 'specialist') {
        const e = sel.eng(a.payload.engId);
        wo.crew.push(e.id); inc.assigned.push(e.id);
        e.availability = 'Assigned'; e.assignment = inc.id;
        const to = sel.tr(inc.trId).coords; const eta = sel.etaMin(e, to);
        e.move = { from: e.pos, to: G.offset(to, 25, -15), start: S().clock, dur: eta * 60 };
        const esc = S().escalations.find(x => x.incidentId === inc.id && x.status === 'Awaiting Supervisor Approval');
        if (esc) { esc.status = 'Specialist Dispatched'; esc.history.push({ t: S().clock, text: 'Supervisor approved adding ' + e.name }); }
        agent('escalation', { status: 'Completed', output: 'Specialist ' + e.name + ' dispatched; existing crew retained. ETA ' + eta + ' min.' });
        log('WORKFORCE', 'Specialist ' + e.name + ' added to ' + wo.id + ' (ETA ' + eta + ' min)', { type: 'engineer', id: e.id, incident: inc.id }, 'Dispatched');
      } else if (a.type === 'restoration') {
        wo.approvals.restoration = true;
        A.reEnergize();
      }
      if (GridOps.Sim) GridOps.Sim.onApproved(a.type);
      return ok(a.title + ' approved');
    },
    reject(id) {
      const a = S().approvals.find(x => x.id === id); if (!a || a.status !== 'Pending') return err('Approval not pending.');
      a.status = 'Rejected'; a.decidedAt = S().clock;
      if (a.type === 'assignment') { const wo = sel.woForIncident(a.incidentId); wo.crew = []; }
      log('APPROVAL', a.title + ' rejected — revise and resubmit', { type: 'incident', id: a.incidentId }, 'Rejected');
      return ok('Rejected. Revise the request and submit again.');
    },

    /* workforce */
    requestAssignment(incId, leadId, supportIds) {
      const inc = sel.inc(incId); if (!inc || inc.resolvedAt) return err('No active incident selected.');
      if (inc.diagnosis.status !== 'Confirmed') return err('Confirm repair requirements before assigning a crew.');
      const rec = sel.recommend('lead');
      if (!rec.eligible.some(r => r.e.id === leadId)) {
        const ex = rec.excluded.find(r => r.e.id === leadId);
        return err('Assignment blocked: ' + sel.eng(leadId).name + ' is not eligible' + (ex ? ' — ' + ex.reasons.join('; ') : '.'));
      }
      const sup = sel.recommend('support', { exclude: [leadId] });
      const validSupport = (supportIds || []).filter(id => sup.eligible.some(r => r.e.id === id));
      let wo = sel.woForIncident(incId);
      if (wo && WO_STATES.indexOf(wo.state) >= WO_STATES.indexOf('Assigned')) return err('Crew already assigned. Use “Reassign” instead.');
      if (!wo) {
        wo = { id: 'WO-2026-0142', incidentId: incId, trId: inc.trId, title: 'Restore TR-003: replace oil-level indicator & gasket, oil top-up, testing', state: 'Created', crew: [], history: [{ state: 'Created', at: S().clock, by: 'Repair Planning Agent' }], approvals: { assignment: false, safety: false, restoration: false } };
        S().workOrders.unshift(wo);
        log('SYSTEM', 'Work order ' + wo.id + ' created', { type: 'incident', id: incId }, 'Created');
      }
      wo.crew = [leadId].concat(validSupport);
      if (wo.state === 'Created') A.transitionWO(wo.id, 'Awaiting Approval');
      const names = wo.crew.map(id => sel.eng(id).name).join(', ');
      agent('workforce', { status: 'Waiting for Approval', incident: incId, calls: 3, durationMs: 1830, input: 'Skills: ' + REQ.lead.skills.join(', ') + '; severity Critical', output: 'Recommended crew: ' + names, evidence: ['Roster at ' + fmtClock(S().clock), 'Skills matrix', 'Safety authorization register'] });
      A.requestApproval('assignment', incId, 'Crew assignment for ' + wo.id, 'Assign ' + names + ' to ' + incId, { crew: wo.crew.slice() });
      return ok('Crew submitted for supervisor approval');
    },
    reassignLead(incId, newLeadId) {
      const wo = sel.woForIncident(incId); if (!wo || !wo.crew.length) return err('No work order with an assigned crew.');
      if (wo.state === 'Closed') return err('Work order is closed.');
      const rec = sel.recommend('lead', { exclude: wo.crew });
      if (!rec.eligible.some(r => r.e.id === newLeadId)) return err('Reassignment blocked: engineer is not eligible for this job.');
      const old = sel.eng(wo.crew[0]); old.availability = 'Available'; old.assignment = null;
      wo.crew[0] = newLeadId; const e = sel.eng(newLeadId); e.availability = 'Assigned'; e.assignment = incId;
      log('WORKFORCE', 'Work order ' + wo.id + ' reassigned to ' + e.name, { type: 'engineer', id: e.id, incident: incId }, 'Reassigned');
      return ok('Reassigned to ' + e.name);
    },
    requestSpecialist(incId) {
      const rec = sel.recommend('specialist');
      if (!rec.eligible.length) return err('No qualified engineer available for ' + REQ.specialist.label + '. Request support from the division pool.');
      const e = rec.eligible[0].e;
      A.requestApproval('specialist', incId, 'Senior specialist for ' + incId, 'Add ' + e.name + ' (' + e.role + ') to the repair crew; retain existing crew.', { engId: e.id });
      return ok('Specialist request sent for approval');
    },

    /* work orders */
    transitionWO(woId, target, by) {
      const wo = sel.wo(woId); if (!wo) return err('Work order not found.');
      if (!wo.incidentId) return err('Planned work orders are read-only in this demo.');
      const cur = WO_STATES.indexOf(wo.state), tgt = WO_STATES.indexOf(target);
      const special = (wo.state === 'Inspection' && target === 'Repair In Progress') || (wo.state === 'Repair In Progress' && target === 'Awaiting Parts');
      if (tgt !== cur + 1 && !special) return err('Work-order transition rejected: ' + wo.state + ' → ' + target + '. Next allowed step: ' + (WO_STATES[cur + 1] || 'none') + '.');
      const inc = sel.inc(wo.incidentId);
      if (target === 'Assigned' && !wo.approvals.assignment) return err('Work-order transition rejected: supervisor approval of the crew is required.');
      if (target === 'Inspection' && !wo.approvals.safety) return err('Work-order transition rejected: permit-to-work / safety clearance not authorized.');
      if (target === 'Repair In Progress' && !A.partsOnSite(inc.id)) return err('Work-order transition rejected: required parts are not on site yet.');
      if (target === 'Testing' && !inc.repairComplete) return err('Work-order transition rejected: crew has not confirmed repair completion' + (inc.blocker ? ' (blocker: ' + inc.blocker + ')' : '') + '.');
      if (target === 'Restoration Verified') { const v = sel.verification(inc); if (!v.ok) return err('Restoration verification incomplete: ' + v.missing.join(', ') + '.'); }
      wo.state = target; wo.history.push({ state: target, at: S().clock, by: by || 'Operator' });
      const tr = sel.tr(wo.trId);
      if (target === 'En Route') {
        wo.crew.forEach((id, i) => { const e = sel.eng(id); const eta = sel.etaMin(e, tr.coords); e.move = { from: e.pos, to: G.offset(tr.coords, 18 * (i + 1), 12 * i), start: S().clock, dur: eta * 60 }; });
      }
      if (target === 'Arrived') wo.crew.forEach((id, i) => { const e = sel.eng(id); e.move = null; e.pos = G.offset(tr.coords, 18 * (i + 1), 12 * i); });
      if (target === 'Safety Clearance') A.requestApproval('safety', inc.id, 'Permit-to-work for ' + wo.id, 'Isolate 11 kV DO fuses, discharge and earth TR-003 before work.');
      if (target === 'Testing') A.requestApproval('restoration', inc.id, 'Re-energization of TR-003', 'Crew reports repair and tests complete; earths removed; crew clear.');
      if (target === 'Restoration Verified') {
        tr.status = 'healthy'; tr.pendingVerification = false; inc.restoredAt = inc.restoredAt || S().clock;
        agent('restoration', { status: 'Completed', output: 'All verification checks passed.' });
      }
      if (target === 'Closed') A.closeIncident(inc.id);
      const cat = ['Assigned', 'Awaiting Approval'].includes(target) ? 'SYSTEM' : 'FIELD';
      log(cat, wo.id + ' → ' + target, { type: 'incident', id: inc.id }, target);
      agent('monitoring', { status: target === 'Closed' ? 'Completed' : 'Running', incident: inc.id, calls: 1, output: 'Work order at “' + target + '”; SLA ' + sel.sla(inc).label });
      return ok(wo.id + ' moved to ' + target);
    },
    completeRepair(incId) {
      const inc = sel.inc(incId); const wo = sel.woForIncident(incId);
      if (!wo || wo.state !== 'Repair In Progress') return err('Repair can only be completed while the work order is “Repair In Progress”.');
      if (inc.blocker && !inc.blockerCleared) return err('Repair blocked: ' + inc.blocker + '. Resolve the escalation first.');
      inc.repairComplete = true;
      S().reservations.filter(r => r.incidentId === incId && r.status === 'Received').forEach(r => A.advanceReservation(r.id, 'Installed'));
      A.setTelemetry(inc.trId, { oilLevel: 62 }, false);
      log('FIELD', 'Crew confirmed repair complete', { type: 'incident', id: incId }, 'Done');
      return ok('Repair marked complete');
    },
    safetyRestore(incId) {
      const inc = sel.inc(incId); if (!inc.repairComplete) return err('Repair is not complete yet.');
      inc.safetyRestored = true;
      log('FIELD', 'Post-work safety checks done — earths removed, crew clear', { type: 'incident', id: incId }, 'Done');
      return ok('Safety checks recorded');
    },

    /* blockers & escalation */
    setBlocker(incId, text) {
      const inc = sel.inc(incId); inc.blocker = text; inc.blockerCleared = false;
      log('FIELD', 'Blocker reported: ' + text, { type: 'incident', id: incId }, 'Blocked');
    },
    clearBlocker(incId, text) {
      const inc = sel.inc(incId); inc.blockerCleared = true;
      const esc = S().escalations.find(x => x.incidentId === incId && x.status !== 'Resolved');
      if (esc) { esc.status = 'Resolved'; esc.history.push({ t: S().clock, text: 'Blocker cleared' }); }
      log('FIELD', text || 'Blocker cleared — repair resumed', { type: 'incident', id: incId }, 'Resolved');
    },
    triggerEscalation(incId, reason) {
      const inc = sel.inc(incId); if (!inc || inc.resolvedAt) return err('No active incident.');
      if (S().escalations.some(e => e.incidentId === incId && e.status !== 'Resolved')) return err('An escalation is already open for this incident.');
      const wo = sel.woForIncident(incId);
      const esc = {
        id: 'ESC-2026-001', incidentId: incId, at: S().clock, issue: reason || 'Repair completion delayed.',
        blocker: inc.blocker || 'Repair progress behind plan — cause not yet reported',
        woState: wo ? wo.state : 'No work order',
        parts: A.partsOnSite(incId) ? 'All required parts on site' : 'Parts pending',
        specialistNeeded: !!inc.blocker,
        recommended: inc.blocker ? 'Assign a qualified senior specialist.' : 'Request a status update from the crew.',
        existing: 'Retain on incident.', status: 'Awaiting Supervisor Approval', history: [{ t: S().clock, text: 'Escalation triggered at ' + fmtDur(S().clock - inc.detectedAt) + ' elapsed' }]
      };
      if (S().escalations.some(e => e.id === esc.id)) esc.id = 'ESC-2026-00' + (S().escalations.length + 1);
      S().escalations.push(esc);
      agent('escalation', { status: 'Waiting for Approval', incident: incId, calls: 4, durationMs: 2610, input: 'SLA elapsed ' + fmtDur(S().clock - inc.detectedAt) + ' / threshold ' + fmtDur(CFG.sla.escalationThresholdSec), output: 'Blocker: ' + esc.blocker + '. Recommendation: ' + esc.recommended, evidence: ['Work order state: ' + esc.woState, esc.parts, 'Crew field note ' + fmtClock(S().clock - 1500)] });
      log('SLA', 'Escalation ' + esc.id + ': ' + esc.issue, { type: 'incident', id: incId }, 'Escalated');
      if (esc.specialistNeeded) A.requestSpecialist(incId);
      return ok('Escalation raised');
    },
    escalationAction(escId, action) {
      const esc = S().escalations.find(e => e.id === escId); if (!esc) return err('Escalation not found.');
      const msgs = {
        status: 'Status update requested from crew — reply: “IR test value low; awaiting specialist decision.”',
        supervisor: 'Escalated to the Assistant Executive Engineer (demo role)',
        parts: 'Additional parts request opened — see Inventory',
        ack: 'Escalation alert acknowledged by operator'
      };
      if (action === 'ack') esc.acknowledged = true;
      if (action === 'supervisor') esc.level = 'AEE';
      esc.history.push({ t: S().clock, text: msgs[action] });
      log('SLA', msgs[action], { type: 'incident', id: esc.incidentId }, 'Updated');
      return ok(msgs[action]);
    },

    /* complaints */
    ingestComplaints(batch) {
      const st = S(); const inc = sel.liveIncident();
      const incoming = D.complaintsOutage.filter(c => c.batch === batch).map(clone);
      if (batch === 2) incoming.push(clone(D.complaintUnrelated));
      let linked = 0, separate = 0;
      incoming.forEach(c => {
        if (st.complaints.some(x => x.id === c.id)) return;
        if (inc && !inc.resolvedAt && c.trId === inc.trId) { c.incidentId = inc.id; c.status = 'Linked'; linked++; }
        else { c.incidentId = null; c.status = 'Open'; separate++; }
        st.complaints.unshift(c);
      });
      const total = st.complaints.filter(c => inc && c.incidentId === inc.id).length;
      agent('comms', { status: 'Running', incident: inc && inc.id, calls: 2, durationMs: 940, input: incoming.length + ' new complaints', output: linked + ' linked to ' + (inc ? inc.id : '—') + ' (' + total + ' total). ' + separate + ' kept separate. 0 duplicate incidents created.', evidence: ['Consumer → transformer index', 'Active incident register'] });
      log('CUSTOMER', linked + ' complaints linked to ' + (inc ? inc.id : '—') + ' · ' + separate + ' unrelated kept separate · 0 duplicate incidents', { type: 'incident', id: inc ? inc.id : null }, 'Linked');
      return ok(linked + ' complaints linked');
    },
    simulateNotification(channel, text) {
      const inc = sel.liveIncident(); if (!inc) return err('No active outage to notify about.');
      const n = inc.affected - inc.restoration.metersRestored;
      S().commLog.unshift({ t: S().clock, channel, recipients: n, text, status: 'Simulated — not sent' });
      log('CUSTOMER', 'Consumer update simulated via ' + channel + ' to ' + n + ' consumers (not sent)', { type: 'incident', id: inc.id }, 'Simulated');
      return ok('Notification simulated — no messages were sent');
    },

    /* restoration */
    reEnergize() {
      const inc = sel.liveIncident(); const tr = sel.tr(inc.trId);
      A.setTelemetry(tr.id, { voltage: 431, load: 64, oilTemp: 61, windingTemp: 72, protection: 'Normal', loadNote: '' });
      tr.pendingVerification = true;
      inc.restoration.metersRestored = inc.affected - 5;
      S().complaints.forEach(c => { if (c.incidentId === inc.id && c.pillar !== 'DP-03-B' && c.status !== 'Resolved') c.status = 'Resolved'; });
      agent('restoration', { status: 'Running', incident: inc.id, calls: 3, durationMs: 1520, input: 'Re-energization approved', output: 'Smart meters restored ' + inc.restoration.metersRestored + ' / ' + inc.affected + '; 5 complaints remain open (all on DP-03-B).', evidence: ['Meter power-up events (sim)', 'SCADA feeder status (sim)', 'Complaint register'] });
      log('FIELD', 'TR-003 re-energized — output normal; ' + inc.restoration.metersRestored + ' / ' + inc.affected + ' meters restored', { type: 'incident', id: inc.id }, 'Partial');
    },
    investigateDownstream(incId) {
      const inc = sel.inc(incId); if (!inc || inc.restoration.metersRestored === 0) return err('Re-energize the transformer before investigating downstream.');
      if (inc.restoration.downstream !== 'none') return ok('Downstream investigation already ' + inc.restoration.downstream);
      inc.restoration.downstream = 'investigating';
      log('AI', 'Downstream investigation started — 5 meters silent, all on pillar DP-03-B', { type: 'incident', id: incId }, 'Running');
      return ok('Downstream investigation started');
    },
    downstreamFound(incId) {
      const inc = sel.inc(incId); inc.restoration.downstream = 'found';
      inc.restoration.downstreamFinding = 'LT fuse blown on distribution pillar DP-03-B (5 consumers).';
      log('FIELD', 'Downstream fault found: LT fuse blown at DP-03-B', { type: 'incident', id: incId }, 'Found');
    },
    fixDownstream(incId) {
      const inc = sel.inc(incId); if (inc.restoration.downstream !== 'found') return err('Find the downstream fault first.');
      inc.restoration.downstream = 'resolved'; inc.restoration.metersRestored = inc.affected;
      S().complaints.forEach(c => { if (c.incidentId === inc.id) c.status = 'Resolved'; });
      inc.restoredAt = S().clock;
      log('FIELD', 'LT fuse replaced at DP-03-B — ' + inc.affected + ' / ' + inc.affected + ' meters restored', { type: 'incident', id: incId }, 'Restored');
      agent('restoration', { status: 'Running', output: 'All ' + inc.affected + ' meters restored; 0 open complaints. Ready for verification.' });
      return ok('Downstream fault fixed');
    },
    closeIncident(incId) {
      const inc = sel.inc(incId); const st = S(); const wo = sel.woForIncident(incId);
      inc.resolvedAt = st.clock;
      wo.crew.forEach(id => { const e = sel.eng(id); e.availability = 'Available'; e.assignment = null; });
      st.maintenance.unshift({ id: 'MNT-1024', trId: inc.trId, date: window.GRIDOPS_CONFIG.demoDate, type: 'Corrective', engineer: wo.crew.map(id => sel.eng(id).name).join(', '),
        inspected: 'Oil-level indicator, flange gasket, oil, windings (IR test)', replaced: 'OLI-250-A, GK-200, oil top-up 100 L',
        observations: 'Critical outage ' + inc.id + '. ' + (inc.diagnosis.finding || ''), nextService: '2026-12-02', status: 'Completed', components: ['oli', 'tank', 'windings'] });
      Object.values(st.agents).forEach(a => { if (a.incident === incId && a.status !== 'Completed') a.status = 'Completed'; });
      agent('orchestrator', { status: 'Completed', output: 'Incident closed after verified restoration.' });
      inc.report = true;
    }
  };

  GridOps.sel = sel;
  GridOps.A = A;
  GridOps.fmt = { clock: fmtClock, dur: fmtDur };
})();
