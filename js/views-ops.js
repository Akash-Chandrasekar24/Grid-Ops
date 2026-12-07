/* GridOps AI — operational module views */
(function () {
  const GO = window.GridOps;
  const D = window.GRIDOPS_DATA;
  const CFG = window.GRIDOPS_CONFIG;
  const U = () => GO.U;
  const V = GO.V;
  const fmt = () => GO.fmt;

  const head = (title, lede, actions) => '<div class="page-head"><div><h1>' + title + '</h1><p class="lede">' + lede + '</p></div>' + (actions ? '<div class="btns">' + actions + '</div>' : '') + '</div>';
  const kpiRow = (items) => '<div class="kpis kpis-sm">' + items.map(([l, v, cls, ic]) => '<div class="kpi kpi-static kpi-' + (cls || 'info') + '"><span class="kpi-ic">' + U().icon(ic || 'circle') + '</span><span class="kpi-v">' + v + '</span><span class="kpi-l">' + U().esc(l) + '</span></div>').join('') + '</div>';

  /* ---------- Incidents ---------- */
  V.incidents = function () {
    const { esc, badge, btn, table, stateBox } = U(); const S = GO.S; const ui = GO.ui; const sel = GO.sel;
    const filters = ['Active', 'Critical', 'Investigating', 'Awaiting Parts', 'Repair In Progress', 'Escalated', 'Resolved', 'All'];
    const match = (i) => {
      const st = sel.incidentStatus(i); const f = ui.incidentFilter;
      if (f === 'All') return true; if (f === 'Active') return st !== 'Resolved'; if (f === 'Critical') return i.severity === 'Critical';
      return st === f;
    };
    const rows = S.incidents.filter(match).map(i => {
      const sla = sel.sla(i);
      return '<tr class="' + (ui.selIncident === i.id ? 'is-sel' : '') + '"><td><button class="link mono" data-action="open-incident" data-id="' + i.id + '">' + i.id + '</button></td><td><button class="link mono" data-action="select-tr" data-id="' + i.trId + '">' + i.trId + '</button></td><td>' + esc(i.location.replace(' (demo area)', '')) + '</td><td>' + esc(i.type) + '</td><td>' + badge(i.severity) + '</td>' +
        '<td class="mono">' + (i.historic ? i.date + ' ' + i.detectedAt : fmt().clock(i.detectedAt)) + '</td><td class="num">' + i.affected + '</td><td>' + esc((i.assigned || []).map(id => (sel.eng(id) || { name: id }).name).join(', ') || '—') + '</td><td>' + badge(sla.label) + '</td><td>' + badge(sel.incidentStatus(i)) + '</td></tr>';
    });
    const inc = sel.inc(ui.selIncident) || sel.liveIncident();
    const html = head('Incidents &amp; work orders', 'Every outage, its evidence and its work order in one place. Work orders only move through valid steps.') +
      '<div class="chips" role="group" aria-label="Filter incidents">' + filters.map(f => '<button type="button" class="chip' + (ui.incidentFilter === f ? ' is-on' : '') + '" data-action="inc-filter" data-id="' + f + '" aria-pressed="' + (ui.incidentFilter === f) + '">' + f + '</button>').join('') + '</div>' +
      '<section class="panel">' + table(['Incident', 'Transformer', 'Location', 'Type', 'Severity', 'Detected', 'Consumers', 'Engineer', 'SLA', 'Status'], rows, { empty: 'No incidents match “' + ui.incidentFilter + '”.' }) + '</section>' +
      (inc ? V.incidentDetail(inc) : stateBox('empty', 'No incident selected', 'Choose an incident from the table.')) +
      '<section class="panel"><header><h3>Planned work orders</h3>' + U().sim() + '</header>' + table(['Work order', 'Transformer', 'Title', 'State', 'Crew'], S.workOrders.filter(w => w.planned).map(w => '<tr><td class="mono">' + w.id + '</td><td class="mono">' + w.trId + '</td><td>' + esc(w.title) + '</td><td>' + esc(w.state) + '</td><td>' + esc(w.crew.map(id => sel.eng(id).name).join(', ') || '—') + '</td></tr>')) + '</section>';
    return { html, after: () => V.incidentAfter && V.incidentAfter(inc) };
  };

  V.incidentDetail = function (inc) {
    const { esc, badge, btn, kv, stateBox, table, icon } = U(); const S = GO.S; const sel = GO.sel; const ui = GO.ui;
    const tabs = [['summary', 'Summary'], ['evidence', 'Sensor evidence'], ['ai', 'AI investigation'], ['maint', 'Maintenance'], ['parts', 'Parts'], ['crew', 'Crew'], ['wo', 'Work order'], ['complaints', 'Complaints'], ['esc', 'Escalations'], ['restore', 'Restoration']];
    const tab = ui.incidentTab;
    const wo = sel.woForIncident(inc.id);
    let body = '';
    if (inc.historic) {
      body = kv([['Transformer', inc.trId], ['Type', esc(inc.type)], ['Confirmed cause', esc(inc.confirmedCause)], ['Date', inc.date + ' ' + inc.detectedAt], ['Restoration time', inc.durationMin + ' min'], ['Affected consumers', String(inc.affected)], ['Engineer', esc(inc.assigned.join(', '))], ['SLA', inc.slaMet ? 'Met' : 'Breached']]) +
        '<p class="fine">Historical record (simulated). Full tabbed detail is available for the live demo incident.</p>';
      return '<section class="panel inc-detail"><header><div class="ctx-title"><h2 class="mono">' + inc.id + '</h2>' + badge('Resolved') + '</div></header>' + body + '</section>';
    }
    const tr = sel.tr(inc.trId);
    if (tab === 'summary') {
      body = '<div class="split"><div>' + kv([['Transformer', '<button class="link mono" data-action="select-tr" data-id="' + tr.id + '">' + tr.id + '</button> · ' + tr.capacityKVA + ' kVA'], ['Location', esc(inc.location)], ['Type', esc(inc.type)], ['Severity', badge(inc.severity)], ['Detected', fmt().clock(inc.detectedAt)], ['Affected consumers', String(inc.affected)], ['Status', badge(sel.incidentStatus(inc))],
        ['Diagnosis', inc.diagnosis.status === 'Confirmed' ? '<span class="confirmed">' + icon('badge-check') + 'Confirmed</span> — ' + esc(inc.diagnosis.finding) : '<span class="hypo">' + icon('circle-help') + 'Hypothesis only</span> — awaiting field inspection'],
        ['Blocker', inc.blocker ? esc(inc.blocker) + (inc.blockerCleared ? ' (cleared)' : '') : 'None']]) + '</div><div>' + V.slaBar(inc) + '<h3>Timeline</h3><ol class="timeline">' + inc.timeline.slice(-8).reverse().map(e => '<li><span class="mono">' + fmt().clock(e.t) + '</span><span class="cat c-' + e.cat + '">' + e.cat + '</span><span>' + esc(e.text) + '</span></li>').join('') + '</ol></div></div>';
    } else if (tab === 'evidence') {
      body = V.teleTiles(tr) + U().chartBox('ch-inc-ev', 200, 'Oil and winding temperature');
    } else if (tab === 'ai') {
      body = S.investigation.status === 'complete' ? '<p>Possible causes: <strong>sustained overloading, low oil level, cooling problem</strong>. Root cause ' + (inc.diagnosis.status === 'Confirmed' ? '<span class="confirmed">confirmed in the field</span>.' : '<span class="hypo">not yet confirmed</span>.') + '</p>' + btn('Open AI investigation', 'investigate', 'data-id="' + tr.id + '"', 'btn-primary', 'sparkles')
        : stateBox('info', 'Investigation ' + (S.investigation.status === 'running' ? 'running' : 'not started'), 'The Fault Diagnosis Agent is collecting evidence.', btn('Open AI investigation', 'investigate', 'data-id="' + tr.id + '"', '', 'sparkles'));
    } else if (tab === 'maint') {
      body = V.maintTimeline(tr.id);
    } else if (tab === 'parts') {
      const req = inc.requirements || [];
      body = req.length ? table(['Required part', 'Qty', 'Why', 'Reservation', 'Station', 'Status'], req.map(q => { const r = sel.reservationsFor(inc.id).find(x => x.partNo === q.partNo); return '<tr><td><button class="link mono" data-action="select-part" data-id="' + q.partNo + '">' + q.partNo + '</button></td><td>' + q.qty + '</td><td>' + esc(q.why) + '</td><td class="mono">' + (r ? r.id : '—') + '</td><td>' + (r ? sel.station(r.stationId).short : '—') + '</td><td>' + (r ? badge(r.status) : badge('Open', 'Not reserved')) + '</td></tr>'; })) + '<div class="btns">' + btn('Open spare-part finder', 'goto-inventory', 'data-part="OLI-250-A"', '', 'package-search') + '</div>'
        : stateBox('info', 'Repair requirements not confirmed', 'Parts are defined after the authorized field inspection confirms the fault.');
    } else if (tab === 'crew') {
      body = wo && wo.crew.length ? table(['Engineer', 'Role', 'Authorization', 'Status'], wo.crew.map(id => { const e = sel.eng(id); return '<tr><td><button class="link" data-action="select-eng" data-id="' + id + '">' + esc(e.name) + '</button></td><td>' + esc(e.role) + '</td><td>' + esc(e.safety.level) + '</td><td>' + badge(e.availability) + '</td></tr>'; })) + (wo.approvals.assignment ? '' : '<p class="fine">Waiting for supervisor approval.</p>')
        : stateBox('info', 'No crew assigned', 'Use the Workforce page to recommend and assign an eligible crew.', btn('Open workforce', 'goto-workforce', '', '', 'users'));
    } else if (tab === 'wo') {
      body = wo ? V.woControls(wo, inc) : stateBox('info', 'No work order yet', 'A work order is created when a crew is submitted for approval.');
    } else if (tab === 'complaints') {
      const cs = S.complaints.filter(c => c.incidentId === inc.id);
      body = '<p>' + cs.length + ' complaints linked · ' + sel.openComplaints(inc.id) + ' open. Duplicate incidents created: 0.</p>' + table(['Complaint', 'Consumer', 'Channel', 'Pillar', 'Type', 'Time', 'Status'], cs.slice(0, 60).map(c => '<tr><td class="mono">' + c.id + '</td><td class="mono">' + c.consumerId + '</td><td>' + esc(c.channel) + '</td><td class="mono">' + (c.pillar || '—') + '</td><td>' + esc(c.type) + '</td><td class="mono">' + fmt().clock(c.createdAt) + '</td><td>' + badge(c.status) + '</td></tr>'), { empty: 'No complaints linked yet.' });
    } else if (tab === 'esc') {
      const es = S.escalations.filter(e => e.incidentId === inc.id);
      body = es.length ? es.map(V.escCard).join('') : stateBox('empty', 'No escalations', 'An escalation is raised automatically if repair is not complete ' + fmt().dur(CFG.sla.escalationThresholdSec) + ' after detection.');
    } else if (tab === 'restore') {
      body = V.restoration(inc);
    }
    return '<section class="panel inc-detail" aria-label="Incident detail"><header><div class="ctx-title"><h2 class="mono">' + inc.id + '</h2>' + badge(inc.severity) + badge(sel.incidentStatus(inc)) + '</div>' + btn('Generate incident report', 'report', 'data-id="' + inc.id + '"', 'btn-ghost', 'file-text') + '</header>' +
      '<div class="tabs" role="tablist">' + tabs.map(([id, l]) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="tab' + (tab === id ? ' is-on' : '') + '" data-action="inc-tab" data-id="' + id + '">' + l + '</button>').join('') + '</div><div class="tab-body">' + body + '</div></section>';
  };
  V.incidentAfter = function (inc) {
    if (!inc || inc.historic || GO.ui.incidentTab !== 'evidence') return;
    const t = GO.sel.tr(inc.trId); const h = t.history; const n = Math.min(40, h.t.length); const C = U().C;
    U().chart('ch-inc-ev', { type: 'line', data: { labels: h.t.slice(-n).map(x => fmt().clock(x).slice(0, 5)), datasets: [
      { label: 'Oil °C', data: h.oilTemp.slice(-n), borderColor: C.amber, pointRadius: 0, borderWidth: 1.6 },
      { label: 'Winding °C', data: h.windingTemp.slice(-n), borderColor: C.violet, pointRadius: 0, borderWidth: 1.6 },
      { label: 'Load %', data: h.load.slice(-n), borderColor: C.blue, pointRadius: 0, borderWidth: 1.6 }] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } } } } });
  };

  V.woControls = function (wo, inc) {
    const { esc, btn } = U(); const W = GO.consts.WO_STATES; const cur = W.indexOf(wo.state);
    const next = W[cur + 1];
    const extras = [];
    if (wo.state === 'Repair In Progress' && !inc.repairComplete) extras.push(btn('Mark repair complete', 'repair-complete', '', '', 'wrench'));
    if (wo.state === 'Repair In Progress' && !A_partsInstalled(inc)) extras.push(btn('Mark parts installed', 'parts-install', '', 'btn-ghost', 'package-check'));
    if (inc.repairComplete && !inc.safetyRestored) extras.push(btn('Record post-work safety checks', 'safety-restore', '', '', 'shield-check'));
    if (wo.state === 'Safety Clearance' && !wo.approvals.safety) extras.push('<span class="fine">Waiting for permit-to-work approval.</span>');
    return V.woStepper(wo, false) +
      '<div class="wo-actions">' + (next ? btn('Advance to “' + next + '”', 'wo-advance', 'data-id="' + wo.id + '" data-to="' + next + '"', 'btn-primary', 'arrow-right') : '') +
      (wo.state === 'Inspection' ? btn('Skip to “Repair In Progress” (parts on site)', 'wo-advance', 'data-id="' + wo.id + '" data-to="Repair In Progress"', '', 'skip-forward') : '') +
      extras.join('') +
      '<label class="field inline"><span>Try any state</span><select id="wo-target" aria-label="Target state">' + W.map(s => '<option' + (s === next ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      btn('Apply', 'wo-try', 'data-id="' + wo.id + '"', 'btn-ghost', 'check') + '</div>' +
      '<p class="fine">Approval, safety clearance and restoration verification cannot be skipped. Invalid moves are rejected with a reason.</p>';
  };
  function A_partsInstalled(inc) { return GO.sel.reservationsFor(inc.id).every(r => r.status === 'Installed'); }

  V.restoration = function (inc) {
    const { esc, btn, badge, icon } = U(); const v = GO.sel.verification(inc); const r = inc.restoration; const wo = GO.sel.woForIncident(inc.id);
    const st = v.ok ? 'ok' : r.metersRestored ? 'warn' : 'muted';
    let actions = '';
    if (r.metersRestored > 0 && r.metersRestored < inc.affected) {
      if (r.downstream === 'none') actions += btn('Investigate possible downstream outage', 'downstream', '', 'btn-primary', 'search');
      if (r.downstream === 'investigating') actions += btn('Record field finding', 'downstream-found', '', '', 'clipboard-check');
      if (r.downstream === 'found') actions += btn('Replace LT fuse and restore', 'downstream-fix', '', 'btn-primary', 'zap');
    }
    if (wo && wo.state === 'Testing') actions += btn('Verify restoration', 'wo-advance', 'data-id="' + wo.id + '" data-to="Restoration Verified"', v.ok ? 'btn-primary' : '', 'badge-check');
    if (wo && wo.state === 'Restoration Verified') actions += btn('Close incident', 'wo-advance', 'data-id="' + wo.id + '" data-to="Closed"', 'btn-primary', 'lock');
    return '<div class="verify"><h3>Restoration verification</h3><ul class="checks">' + v.checks.map(c => '<li class="' + (c.ok ? 'ok' : 'no') + '">' + icon(c.ok ? 'circle-check' : 'circle-x') + '<span>' + esc(c.label) + '</span><b>' + esc(c.value) + '</b></li>').join('') + '</ul>' +
      '<p class="verify-st st-' + st + '"><strong>Status:</strong> ' + esc(v.status) + '</p>' +
      (r.downstreamFinding ? '<p>' + icon('map-pin') + ' ' + esc(r.downstreamFinding) + (r.downstream === 'resolved' ? ' — fixed.' : '') + '</p>' : '') +
      '<div class="btns">' + actions + '</div><p class="fine">The incident cannot close while any check is incomplete. Meter events and complaint counts are simulated.</p></div>';
  };

  V.escCard = function (e) {
    const { esc, btn, badge } = U(); const pend = GO.sel.pendingApprovals().find(a => a.incidentId === e.incidentId && a.type === 'specialist');
    return '<div class="esc-card"><div class="esc-top"><strong>Escalation alert</strong><span class="mono">' + e.id + '</span>' + badge(e.status === 'Resolved' ? 'Resolved' : e.status === 'Awaiting Supervisor Approval' ? 'Pending' : 'Assigned', e.status) + (e.acknowledged ? badge('Approved', 'Acknowledged') : '') + '</div>' +
      U().kv([['Incident', e.incidentId], ['Issue', esc(e.issue)], ['Identified blocker', esc(e.blocker)], ['Work-order status at escalation', esc(e.woState)], ['Spare parts', esc(e.parts)], ['Specialist needed', e.specialistNeeded ? 'Yes' : 'Not yet determined'], ['Recommended action', esc(e.recommended)], ['Existing engineer', esc(e.existing)], ['Raised', fmt().clock(e.at) + (e.level ? ' · escalated to ' + e.level : '')]]) +
      '<div class="btns">' + (pend ? btn('Approve specialist', 'approve', 'data-id="' + pend.id + '"', 'btn-primary', 'check') + btn('Reject', 'reject', 'data-id="' + pend.id + '"', 'btn-ghost', 'x') : '') +
      btn('Request status update', 'esc-act', 'data-id="' + e.id + '" data-a="status"', 'btn-sm', 'message-square') + btn('Escalate to supervisor', 'esc-act', 'data-id="' + e.id + '" data-a="supervisor"', 'btn-sm', 'arrow-up-circle') +
      (!pend && e.status !== 'Resolved' && !e.specialistNeeded ? btn('Add specialist', 'add-specialist', '', 'btn-sm', 'user-plus') : '') +
      btn('Request additional parts', 'goto-inventory', 'data-part="OLI-250-A"', 'btn-sm', 'package-plus') + btn('Reassign work order', 'goto-workforce', '', 'btn-sm', 'repeat') +
      (!e.acknowledged ? btn('Acknowledge', 'esc-act', 'data-id="' + e.id + '" data-a="ack"', 'btn-sm btn-ghost', 'check') : '') + '</div>' +
      '<h4>History</h4><ol class="timeline">' + e.history.slice().reverse().map(h => '<li><span class="mono">' + fmt().clock(h.t) + '</span><span>' + esc(h.text) + '</span></li>').join('') + '</ol></div>';
  };

  /* ---------- Inventory ---------- */
  V.inventory = function () {
    const { esc, badge, btn, table, stateBox, select, input, icon } = U(); const S = GO.S; const ui = GO.ui; const sel = GO.sel;
    let total = 0, avail = 0, rsv = 0, low = 0, crit = 0;
    D.parts.forEach(p => { const t = sel.stockTotals(p.partNo); avail += t.available; rsv += t.reserved; if (p.critical && t.available === 0) crit++; });
    Object.keys(S.stock).forEach(st => D.parts.forEach(p => { if (S.stock[st][p.partNo].available <= p.reorder) low++; }));
    total = avail + rsv;
    const pending = S.reservations.filter(r => ['Transfer Requested', 'Dispatched'].includes(r.status)).length;
    const live = sel.liveIncident(); const canReserve = live && !live.resolvedAt;
    const part = sel.part(ui.invPart) || D.parts[0];
    const req = live && live.requirements ? live.requirements.find(q => q.partNo === part.partNo) : null;
    const resp = D.stations.find(s => s.responsible);
    const respStock = S.stock[resp.id][part.partNo].available;
    const compRows = D.stations.slice().sort((a, b) => a.roadKm - b.roadKm).map(st => { const s = S.stock[st.id][part.partNo];
      return '<tr class="' + (s.available ? '' : 'row-muted') + '"><td>' + esc(st.short) + (st.responsible ? ' <span class="fine">(responsible)</span>' : '') + '</td><td class="num">' + s.available + '</td><td class="num">' + s.reserved + '</td><td class="num">' + st.roadKm + ' km</td><td>' + (s.available ? st.etaMin + ' min' : '—') + '</td><td>' +
        (canReserve ? btn(s.available ? 'Reserve' : 'Out of stock', 'reserve', 'data-st="' + st.id + '" data-part="' + part.partNo + '"' + (s.available ? '' : ' aria-disabled="true"'), 'btn-sm' + (s.available ? '' : ' btn-ghost'), 'lock') : '<span class="fine">No active incident</span>') + '</td></tr>'; });
    const rsvRows = S.reservations.map(r => {
      const flow = r.local ? ['Reserved', 'Dispatched', 'Received', 'Installed'] : GO.consts.RSV_FLOW;
      const nx = flow[flow.indexOf(r.status) + 1];
      const label = { 'Transfer Requested': 'Request transfer', Dispatched: 'Mark dispatched', Received: 'Mark received', Installed: 'Mark installed' }[nx];
      return '<tr><td class="mono">' + r.id + '</td><td><button class="link mono" data-action="select-part" data-id="' + r.partNo + '">' + r.partNo + '</button></td><td class="num">' + r.qty + '</td><td>' + sel.station(r.stationId).short + '</td><td class="mono">' + r.incidentId + '</td><td>' + badge(r.status) + '</td><td class="btns">' +
        (nx && r.status !== 'Cancelled' ? btn(label, 'rsv-next', 'data-id="' + r.id + '" data-to="' + nx + '"', 'btn-sm', 'arrow-right') : '') + (r.status === 'Reserved' ? btn('Cancel', 'rsv-cancel', 'data-id="' + r.id + '"', 'btn-sm btn-ghost', 'x') : '') + '</td></tr>';
    });
    const q = ui.invSearch.toLowerCase();
    const invRows = [];
    D.parts.forEach(p => Object.keys(S.stock).forEach(stId => {
      if (ui.invStation !== 'ALL' && ui.invStation !== stId) return;
      if (q && !(p.partNo + ' ' + p.name + ' ' + p.compat).toLowerCase().includes(q)) return;
      const s = S.stock[stId][p.partNo]; const status = s.available === 0 ? 'Out of stock' : s.available <= p.reorder ? 'Low stock' : 'In stock';
      invRows.push('<tr><td><button class="link mono" data-action="select-part" data-id="' + p.partNo + '">' + p.partNo + '</button></td><td>' + esc(p.name) + '</td><td>' + esc(p.compat) + '</td><td>' + sel.station(stId).short + '</td><td class="num">' + s.available + '</td><td class="num">' + s.reserved + '</td><td class="num">' + p.reorder + '</td><td>' + badge(status === 'In stock' ? 'Received' : status === 'Low stock' ? 'Pending' : 'Rejected', status) + '</td></tr>');
    }));
    const alt = part.alt ? sel.part(part.alt) : null;
    const html = head('Inventory', 'Spare parts across simulated EB stores. Stock cannot be reserved twice for the same need.') +
      kpiRow([['Total spare parts', total, 'info', 'boxes'], ['Available stock', avail, 'ok', 'package'], ['Reserved stock', rsv, 'info', 'lock'], ['Low-stock lines', low, low ? 'warn' : 'ok', 'trending-down'], ['Pending transfers', pending, pending ? 'warn' : 'ok', 'arrow-left-right'], ['Critical shortages', crit, crit ? 'crit' : 'ok', 'octagon-alert']]) +
      '<div class="inv-grid"><section class="panel"><header><h3>Spare-part finder</h3>' + U().sim() + '</header>' +
      '<div class="finder-top">' + select('invPart', D.parts.map(p => [p.partNo, p.partNo + ' — ' + p.name]), part.partNo, 'Component') +
      '<div class="req-card">' + U().kv([['Required component', esc(part.name)], ['Part number', '<span class="mono">' + part.partNo + '</span>'], ['Quantity', req ? String(req.qty) + ' (for ' + live.id + ')' : '—'], ['Nearest station', esc(resp.short) + ': ' + (respStock ? respStock + ' in stock' : '<b class="txt-crit">Out of stock</b>')]]) + '</div></div>' +
      (!respStock ? stateBox('warn', 'No stock at the responsible store', 'Compatible stock is listed below by distance. Delivery times are demo estimates.') : '') +
      table(['Station', 'Available', 'Reserved', 'Distance', 'Est. delivery', ''], compRows) +
      '<div class="btns">' + btn('Show stations on map', 'show-stations', '', 'btn-ghost', 'map') + (req ? '' : (canReserve && live.diagnosis.status !== 'Confirmed' ? '<span class="fine">Reservation opens after the field diagnosis confirms requirements.</span>' : '')) + '</div>' +
      (alt ? '<h4>Compare compatible parts</h4>' + table(['Part', 'Name', 'Fits', 'Total available'], [part, alt].map(p => '<tr><td class="mono">' + p.partNo + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.compat) + '</td><td class="num">' + sel.stockTotals(p.partNo).available + '</td></tr>')) : '') +
      '</section><section class="panel"><header><h3>Reservations &amp; transfers</h3></header>' + table(['ID', 'Part', 'Qty', 'From', 'Incident', 'Status', 'Actions'], rsvRows, { empty: 'No reservations yet.' }) + '</section></div>' +
      '<section class="panel"><header><h3>Stock register</h3><div class="filters">' + input('invSearch', ui.invSearch, 'Search parts', 'Part number, name…') + select('invStation', [['ALL', 'All stations']].concat(D.stations.map(s => [s.id, s.short])), ui.invStation, 'Station') + '</div></header>' +
      table(['Part number', 'Part name', 'Equipment compatibility', 'Warehouse / station', 'Available', 'Reserved', 'Reorder level', 'Status'], invRows) + '</section>';
    return { html };
  };

  /* ---------- Workforce ---------- */
  V.workforce = function () {
    const { esc, badge, btn, table, stateBox, select, input } = U(); const S = GO.S; const ui = GO.ui; const sel = GO.sel;
    const onDuty = S.engineers.filter(e => sel.onDuty(e, S.clock));
    const avail = onDuty.filter(e => e.availability === 'Available'); const assigned = S.engineers.filter(e => e.availability === 'Assigned');
    const off = S.engineers.filter(e => !sel.onDuty(e, S.clock));
    const crews = S.workOrders.filter(w => w.state !== 'Closed' && w.crew.length).length;
    const live = sel.liveIncident(); const active = live && !live.resolvedAt;
    const wo = active ? sel.woForIncident(live.id) : null;
    let rec = '';
    if (!active) rec = stateBox('empty', 'No incident needs a crew', 'Recommendations appear for active incidents.');
    else if (live.diagnosis.status !== 'Confirmed') rec = stateBox('info', 'Waiting for confirmed requirements', 'Crew recommendation runs once the field inspection confirms the repair and required skills.');
    else {
      const r = sel.recommend('lead', { exclude: wo && wo.approvals.assignment ? wo.crew : [] }); const top = r.eligible[0];
      const sup = top ? sel.recommend('support', { exclude: [top.e.id] }).eligible[0] : null;
      const assignedAlready = wo && wo.approvals.assignment;
      rec = (top ? '<div class="rec-card"><div class="rec-main">' + U().kv([['Incident', live.id], ['Required skill', 'Transformer Fault Diagnosis + Repair'], ['Severity', 'Critical'], ['Recommended engineer', '<button class="link" data-action="select-eng" data-id="' + top.e.id + '">' + esc(top.e.name) + '</button>' + (top.e.alias ? ' (' + top.e.alias + ')' : '')], ['Experience', top.e.experience + ' years'], ['Shift', top.e.shift + ' ' + D.shifts[top.e.shift].start + ':00–' + D.shifts[top.e.shift].end + ':00'], ['Current status', top.e.availability], ['Qualification', 'Eligible — ' + esc(top.e.safety.level)], ['Relevant incident experience', top.e.relevantCases + ' completed cases'], ['Estimated response', top.eta + ' min'], ['Support crew', sup ? esc(sup.e.name) + ' (oil handling)' : 'None eligible']]) + '</div>' +
        '<div class="btns">' + (assignedAlready ? '<span class="fine">Crew approved for ' + wo.id + '.</span>' : btn('Assign crew (needs approval)', 'assign-crew', 'data-lead="' + top.e.id + '" data-sup="' + (sup ? sup.e.id : '') + '"', 'btn-primary', 'user-check')) + '</div></div>'
        : stateBox('error', 'No qualified engineer available', 'Every on-duty engineer fails a mandatory check. Request support from the division pool or the next shift.')) +
        '<p class="fine">Ranking order: safety authorization → competency → shift eligibility → availability → experience → response time. Proximity never overrides a failed check.</p>' +
        '<h4>Eligible (' + r.eligible.length + ')</h4>' + table(['Engineer', 'Experience', 'Cases', 'ETA', ''], r.eligible.map(x => '<tr><td><button class="link" data-action="select-eng" data-id="' + x.e.id + '">' + esc(x.e.name) + '</button></td><td>' + x.e.experience + ' y</td><td>' + x.e.relevantCases + '</td><td>' + x.eta + ' min</td><td>' +
          (assignedAlready ? btn('Reassign lead', 'reassign', 'data-id="' + x.e.id + '"', 'btn-sm btn-ghost', 'repeat') : btn('Assign', 'assign-crew', 'data-lead="' + x.e.id + '" data-sup="' + (sup && sup.e.id !== x.e.id ? sup.e.id : '') + '"', 'btn-sm', 'user-check')) + '</td></tr>'), { empty: 'None.' }) +
        '<h4>Excluded (' + r.excluded.length + ')</h4>' + table(['Engineer', 'ETA', 'Reason'], r.excluded.filter(x => !x.e.onLeave || true).map(x => '<tr' + (r.nearest && r.nearest.e.id === x.e.id ? ' class="row-warn"' : '') + '><td><button class="link" data-action="select-eng" data-id="' + x.e.id + '">' + esc(x.e.name) + '</button>' + (r.nearest && r.nearest.e.id === x.e.id ? ' <span class="fine">(nearest)</span>' : '') + '</td><td>' + x.eta + ' min</td><td>' + esc(x.reasons.join(' · ')) + '</td></tr>')) +
        '<div class="btns">' + btn('Add specialist', 'add-specialist', '', '', 'user-plus') + '</div>';
    }
    const q = ui.wfSearch.toLowerCase();
    const skills = Array.from(new Set(S.engineers.flatMap(e => e.skills))).sort();
    const rows = S.engineers.filter(e => (ui.wfShift === 'ALL' || e.shift === ui.wfShift) && (ui.wfSkill === 'ALL' || e.skills.includes(ui.wfSkill)) && (!q || (e.name + ' ' + e.id + ' ' + e.role).toLowerCase().includes(q)) && (ui.wfAvail !== 'NOW' || (sel.onDuty(e, S.clock) && e.availability === 'Available')))
      .map(e => { const st = e.onLeave ? 'On Leave' : !sel.onShift(e, S.clock) ? 'Off Duty' : e.availability; const exp = e.safety.validTill < CFG.demoDate;
        return '<tr><td class="mono">' + e.id + '</td><td><button class="link" data-action="select-eng" data-id="' + e.id + '">' + esc(e.name) + '</button></td><td>' + e.experience + ' y</td><td>' + esc(e.qualification) + '</td><td>' + esc(e.skills.join(', ')) + '</td><td>' + esc(e.safety.level) + (exp ? ' <b class="txt-crit">expired</b>' : '') + '</td><td>' + e.shift + ' ' + D.shifts[e.shift].start + '–' + D.shifts[e.shift].end + '</td><td>' + badge(st) + '</td><td>' + esc(e.assignment || '—') + '</td><td>' + esc(e.zone) + '</td><td>' + esc(e.pastIncidents.length ? e.pastIncidents.length + ' recorded' : '—') + '</td></tr>'; });
    const html = head('Workforce', 'Fictional engineers, shifts and safety authorizations. Assignments need supervisor approval.') +
      kpiRow([['Total engineers', S.engineers.length, 'info', 'users'], ['On duty', onDuty.length, 'info', 'hard-hat'], ['Available', avail.length, 'ok', 'user-check'], ['Assigned', assigned.length, 'info', 'user-cog'], ['Off duty / leave', off.length, 'muted', 'moon'], ['Active repair crews', crews, 'info', 'truck']]) +
      '<div class="wf-grid"><section class="panel"><header><h3>Engineer recommendation</h3>' + U().sim('Fictional data') + '</header>' + rec + '</section>' +
      '<section class="panel"><header><h3>Active assignments</h3></header>' + (assigned.length ? '<ul class="list">' + assigned.map(e => '<li class="row-flex"><button class="link" data-action="select-eng" data-id="' + e.id + '">' + esc(e.name) + '</button><span class="mono fine">' + esc(e.assignment) + '</span>' + badge('Assigned') + '</li>').join('') + '</ul>' : '<p class="fine">No one is assigned.</p>') +
      '<h4>Waiting for approval</h4>' + V.approvalsList() + '</section></div>' +
      '<section class="panel"><header><h3>Engineer directory</h3><div class="filters">' + input('wfSearch', ui.wfSearch, 'Search', 'Name, ID, role…') + select('wfShift', [['ALL', 'All shifts']].concat(Object.keys(D.shifts).map(s => [s, s])), ui.wfShift, 'Shift') + select('wfSkill', [['ALL', 'All skills']].concat(skills.map(s => [s, s])), ui.wfSkill, 'Skill') + select('wfAvail', [['ALL', 'Anyone'], ['NOW', 'Available now']], ui.wfAvail || 'ALL', 'Availability') + '</div></header>' +
      table(['Employee ID', 'Name', 'Experience', 'Qualification', 'Technical skills', 'Safety authorization', 'Shift', 'Availability', 'Current assignment', 'Zone', 'Past incidents'], rows) + '</section>';
    return { html };
  };

  /* ---------- Maintenance ---------- */
  V.maintTimeline = function (trId) {
    const { esc, stateBox } = U(); const S = GO.S;
    const recs = S.maintenance.filter(m => m.trId === trId).slice().sort((a, b) => a.date.localeCompare(b.date));
    const live = S.incidents.find(i => !i.historic && i.trId === trId);
    if (!recs.length) return stateBox('error', 'Missing historical data', 'No maintenance records exist for ' + trId + '. Schedule a baseline inspection before relying on risk estimates.');
    const items = recs.map(m => '<li><span class="mono">' + m.date + '</span><div><strong>' + esc(m.type) + '</strong> — ' + esc(m.observations) + (m.replaced !== '—' ? '<br><span class="fine">Replaced: ' + esc(m.replaced) + '</span>' : '') + '<br><span class="fine">' + esc(m.engineer) + '</span></div></li>');
    if (live) items.push('<li class="tl-crit"><span class="mono">' + CFG.demoDate + '</span><div><strong>Critical outage detected</strong> — ' + live.id + ' at ' + fmt().clock(live.detectedAt) + '</div></li>');
    return '<ol class="mtl">' + items.join('') + '</ol><p class="fine">All records are simulated.</p>';
  };
  V.riskLabel = function (trId) {
    const r = D.risk[trId]; const S = GO.S;
    if (r == null) return 'Insufficient data';
    const overdue = S.maintenance.some(m => m.trId === trId && (m.status === 'Overdue' || m.status === 'Follow-up pending'));
    if (r >= 60 && overdue) return 'Inspection Required';
    return r >= 60 ? 'High Risk' : r >= 35 ? 'Moderate Risk' : 'Low Risk';
  };
  V.maintenance = function () {
    const { esc, badge, table, select, input } = U(); const S = GO.S; const ui = GO.ui;
    const q = ui.mntSearch.toLowerCase();
    const engs = Array.from(new Set(S.maintenance.map(m => m.engineer))).sort();
    const rows = S.maintenance.filter(m => (ui.mntTr === 'ALL' || m.trId === ui.mntTr) && (ui.mntType === 'ALL' || m.type === ui.mntType) && (ui.mntEng === 'ALL' || m.engineer === ui.mntEng) &&
      (!ui.mntFrom || m.date >= ui.mntFrom) && (!ui.mntTo || m.date <= ui.mntTo) && (!q || JSON.stringify(m).toLowerCase().includes(q)))
      .map(m => '<tr><td><button class="link mono" data-action="mnt-tr" data-id="' + m.trId + '">' + m.trId + '</button></td><td class="mono">' + m.date + '</td><td>' + esc(m.type) + '</td><td>' + esc(m.engineer) + '</td><td>' + esc(m.inspected) + '</td><td>' + esc(m.replaced) + '</td><td>' + esc(m.observations) + '</td><td class="mono">' + m.nextService + '</td><td>' + badge(m.status === 'Completed' ? 'Completed_m' : m.status, m.status) + '</td></tr>');
    const risk = S.transformers.map(t => ({ t, r: D.risk[t.id], l: V.riskLabel(t.id) })).sort((a, b) => (b.r == null ? -1 : b.r) - (a.r == null ? -1 : a.r));
    const html = head('Maintenance history', 'Service, inspection and replacement records with simulated condition-based risk.') +
      '<div class="mnt-grid"><section class="panel"><header><h3>Equipment timeline</h3>' + select('mntTimelineTr', S.transformers.map(t => t.id), ui.mntTimelineTr, 'Transformer') + '</header>' + V.maintTimeline(ui.mntTimelineTr) + '</section>' +
      '<section class="panel"><header><h3>Predictive maintenance</h3>' + U().sim('Simulated estimates') + '</header><p class="fine">Risk values are illustrative scores from simulated condition indicators — not a validated model.</p>' +
      '<ul class="risk">' + risk.map(x => '<li><button class="link mono" data-action="mnt-tr" data-id="' + x.t.id + '">' + x.t.id + '</button><div class="bar"><i class="bar-' + (x.r == null ? 'muted' : x.r >= 60 ? 'crit' : x.r >= 35 ? 'warn' : 'ok') + '" style="width:' + (x.r || 0) + '%"></i></div><span class="mono">' + (x.r == null ? '—' : x.r) + '</span>' + badge(x.l) + '</li>').join('') + '</ul></section></div>' +
      '<section class="panel"><header><h3>Maintenance records</h3><div class="filters">' + input('mntSearch', ui.mntSearch, 'Search', 'Text in any field') +
      select('mntTr', [['ALL', 'All transformers']].concat(S.transformers.map(t => [t.id, t.id])), ui.mntTr, 'Transformer') +
      select('mntType', ['ALL', 'Preventive', 'Corrective', 'Inspection'].map(x => [x, x === 'ALL' ? 'All types' : x]), ui.mntType, 'Type') +
      select('mntEng', [['ALL', 'All engineers']].concat(engs.map(e => [e, e])), ui.mntEng, 'Engineer') +
      input('mntFrom', ui.mntFrom, 'From', '', 'date') + input('mntTo', ui.mntTo, 'To', '', 'date') + '</div></header>' +
      table(['Transformer', 'Date', 'Type', 'Engineer', 'Components inspected', 'Components replaced', 'Observations', 'Next service', 'Status'], rows) + '</section>';
    return { html };
  };

  /* ---------- Complaints ---------- */
  V.complaints = function () {
    const { esc, badge, btn, table, select, chartBox } = U(); const S = GO.S; const ui = GO.ui; const sel = GO.sel;
    const cs = S.complaints; const live = sel.liveIncident();
    const linked = cs.filter(c => c.incidentId && !c.historic).length;
    const open = cs.filter(c => c.status !== 'Resolved').length;
    const resolved = cs.filter(c => c.status === 'Resolved').length;
    const liveCount = live ? cs.filter(c => c.incidentId === live.id).length : 0;
    const rows = cs.filter(c => (ui.cmpChannel === 'ALL' || c.channel === ui.cmpChannel) && (ui.cmpStatus === 'ALL' || c.status === ui.cmpStatus))
      .map(c => '<tr><td class="mono">' + c.id + '</td><td class="mono">' + c.consumerId + '</td><td>' + esc(c.channel) + '</td><td>' + esc(c.location) + '</td><td class="mono">' + c.trId + '</td><td class="mono">' + (c.incidentId ? '<button class="link" data-action="open-incident" data-id="' + c.incidentId + '">' + c.incidentId + '</button>' : '—') + '</td><td>' + esc(c.type) + '</td><td class="mono">' + (c.historic ? c.createdLabel : fmt().clock(c.createdAt)) + '</td><td>' + badge(c.status) + '</td></tr>');
    const tpl = D.messageTemplate;
    const html = head('Customer complaints', 'Complaints from every channel, grouped with the incident that caused them so no duplicate incidents are opened.') +
      kpiRow([['Total complaints', cs.length, 'info', 'inbox'], ['Open', open, open ? 'warn' : 'ok', 'mail-warning'], ['Linked to incidents', linked, 'info', 'link'], ['Resolved', resolved, 'ok', 'circle-check']]) +
      '<div class="cmp-grid"><section class="panel"><header><h3>AI complaint correlation</h3>' + U().sim() + '</header>' +
      (live ? '<div class="flow"><div class="flow-n"><b class="mono">' + liveCount + '</b><span>Consumer complaints</span></div><i aria-hidden="true">↓</i><div class="flow-n"><b>Complaint correlation</b><span>Consumer → pillar → transformer index</span></div><i aria-hidden="true">↓</i><div class="flow-n"><b class="mono">' + live.trId + '</b><span>Transformer</span></div><i aria-hidden="true">↓</i><div class="flow-n flow-crit"><b class="mono">' + live.id + '</b><span>One incident · 0 duplicates</span></div></div>' +
        '<p class="fine">' + cs.filter(c => !c.historic && !c.incidentId).length + ' complaint(s) from other transformers were kept separate.</p>'
        : U().stateBox('empty', 'No outage to correlate', 'Complaints raised during an outage are grouped here.')) + '</section>' +
      '<section class="panel"><header><h3>Complaints by channel</h3></header>' + chartBox('ch-cmp', 200, 'Complaints by channel') + '</section>' +
      '<section class="panel"><header><h3>Customer update</h3><span class="simtag">Nothing is sent</span></header>' +
      '<label class="field"><span>Message preview</span><textarea id="notify-text" rows="4">' + esc(tpl) + '</textarea></label>' +
      select('notifyChannel', ['SMS', 'WhatsApp', 'IVRS voice', 'Email', 'Web portal banner'], ui.notifyChannel, 'Channel') +
      '<div class="btns">' + btn('Simulate notification', 'notify', '', 'btn-primary', 'send') + '</div>' +
      '<h4>Communication log</h4>' + (S.commLog.length ? '<ul class="plain">' + S.commLog.map(l => '<li><span class="mono">' + fmt().clock(l.t) + '</span> · ' + esc(l.channel) + ' · ' + l.recipients + ' consumers · <em>' + esc(l.status) + '</em></li>').join('') + '</ul>' : '<p class="fine">No updates simulated yet.</p>') + '</section></div>' +
      '<section class="panel"><header><h3>Complaint register</h3><div class="filters">' + select('cmpChannel', [['ALL', 'All channels']].concat(D.complaintChannels.map(c => [c, c])), ui.cmpChannel, 'Channel') + select('cmpStatus', ['ALL', 'New', 'Open', 'Linked', 'Resolved'].map(x => [x, x === 'ALL' ? 'All statuses' : x]), ui.cmpStatus, 'Status') + '</div></header>' +
      table(['Complaint ID', 'Consumer ID', 'Channel', 'Location', 'Related transformer', 'Incident ID', 'Complaint type', 'Created', 'Status'], rows) + '</section>';
    return {
      html, after() {
        const C = U().C; const ch = D.complaintChannels;
        U().chart('ch-cmp', { type: 'bar', data: { labels: ch.map(c => c.replace(' / IVRS', '')), datasets: [
          { label: 'Linked to an incident', data: ch.map(c => cs.filter(x => x.channel === c && x.incidentId).length), backgroundColor: C.blue, borderRadius: 3 },
          { label: 'Not linked', data: ch.map(c => cs.filter(x => x.channel === c && !x.incidentId).length), backgroundColor: C.grey, borderRadius: 3 }] },
          options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
      }
    };
  };

  /* ---------- SLA ---------- */
  V.sla = function () {
    const { esc, badge, btn, stateBox, kv } = U(); const S = GO.S; const sel = GO.sel;
    const act = sel.activeIncidents();
    const near = act.filter(i => sel.sla(i).label === 'At Risk').length;
    const breach = S.incidents.filter(i => sel.sla(i).label === 'Breached').length;
    const hist = S.incidents.filter(i => i.historic && i.durationMin > 0);
    const done = S.incidents.filter(i => !i.historic && i.restoredAt);
    const avgMin = Math.round((hist.reduce((a, i) => a + i.durationMin, 0) + done.reduce((a, i) => a + (i.restoredAt - i.detectedAt) / 60, 0)) / Math.max(1, hist.length + done.length));
    const escN = S.escalations.length;
    const live = sel.liveIncident();
    const wo = live ? sel.woForIncident(live.id) : null;
    const timer = live ? '<div class="sla-card">' + kv([['Transformer', live.trId], ['Incident started', fmt().clock(live.detectedAt)], ['Current status', live.resolvedAt ? 'Closed' : (wo ? wo.state : sel.incidentStatus(live))], ['Elapsed outage time', '<span class="mono big" data-elapsed="' + live.id + '">' + fmt().dur(sel.sla(live).elapsed) + '</span>'], ['Restoration target', fmt().dur(CFG.sla.targetSec)], ['SLA status', badge(sel.sla(live).label)]]) + V.slaBar(live) + '</div>' : stateBox('empty', 'No active SLA clock', 'Start the simulation to see the live timer.');
    const html = head('SLA monitoring &amp; escalation', 'Restoration clocks run on simulated time. Escalation triggers automatically at the configured threshold.') +
      kpiRow([['Active incidents', act.length, act.length ? 'crit' : 'ok', 'siren'], ['Nearing SLA', near, near ? 'warn' : 'ok', 'timer'], ['SLA breaches (all time, sim)', breach, breach ? 'crit' : 'ok', 'timer-off'], ['Avg. restoration time', fmt().dur(avgMin * 60).slice(0, 5), 'info', 'hourglass'], ['Escalated incidents', escN, escN ? 'warn' : 'ok', 'arrow-up-circle']]) +
      '<div class="sla-grid"><section class="panel"><header><h3>Live incident timer</h3>' + U().sim() + '</header>' + timer +
      (live && !live.resolvedAt ? '<div class="btns">' + btn('Run escalation check', 'esc-check', '', '', 'radar') + '</div><p class="fine">Escalation threshold: ' + fmt().dur(CFG.sla.escalationThresholdSec) + ' (change in Settings before starting a demo).</p>' : '') + '</section>' +
      '<section class="panel"><header><h3>Escalations</h3></header>' + (S.escalations.length ? S.escalations.map(V.escCard).join('') : stateBox('empty', 'No escalations', 'When a repair runs past the threshold, the Escalation Agent finds the blocker and proposes an action for approval.')) + '</section></div>';
    return { html };
  };

  /* ---------- Analytics ---------- */
  V.analytics = function () {
    const { chartBox, btn } = U();
    const live = GO.sel.liveIncident();
    const charts = [['an-health', 'Transformer health distribution'], ['an-loc', 'Outages by transformer (6 months)'], ['an-fault', 'Common fault categories'], ['an-rest', 'Average restoration duration (min)'], ['an-sla', 'SLA compliance (%)'],
      ['an-parts', 'Spare-part consumption'], ['an-short', 'Inventory shortage events'], ['an-wf', 'Workforce allocation now'], ['an-cmp', 'Complaints by channel'], ['an-repeat', 'Repeat transformer failures']];
    const html = head('Analytics &amp; reporting', 'Six months of simulated history for the demo area, plus the current incident.', btn('Generate incident report', 'report', 'data-id="' + (live ? live.id : 'INC-2026-0096') + '"', 'btn-primary', 'file-text')) +
      '<div class="an-grid">' + charts.map(([id, t]) => '<section class="panel"><header><h3>' + t + '</h3>' + U().sim() + '</header>' + chartBox(id, 200, t) + '</section>').join('') + '</div>';
    return {
      html, after() {
        const A = D.analytics; const C = U().C; const S = GO.S; const k = GO.sel.kpis(); const sel = GO.sel;
        const bar = (id, labels, data, color, extra) => U().chart(id, { type: 'bar', data: { labels, datasets: [{ data, backgroundColor: color, borderRadius: 3 }] }, options: Object.assign({ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }, extra || {}) });
        U().chart('an-health', { type: 'doughnut', data: { labels: ['Healthy', 'Warning', 'Critical', 'Offline'], datasets: [{ data: [k.healthy, k.warning, k.critical, k.offline], backgroundColor: [C.green, C.amber, C.red, C.grey], borderColor: '#111F30' }] }, options: { cutout: '62%', plugins: { legend: { position: 'right' } } } });
        const loc = Object.assign({}, A.outagesByLocation); if (live) loc[live.trId] = (loc[live.trId] || 0) + 1;
        bar('an-loc', Object.keys(loc), Object.values(loc), C.blue, { indexAxis: 'y' });
        bar('an-fault', Object.keys(A.faultCategories), Object.values(A.faultCategories), C.violet);
        const done = live && live.restoredAt ? Math.round((live.restoredAt - live.detectedAt) / 60) : null;
        U().chart('an-rest', { type: 'line', data: { labels: A.months.concat(done ? ['Nov (live)'] : []), datasets: [{ label: 'Minutes', data: A.avgRestorationMin.concat(done ? [done] : []), borderColor: C.teal, backgroundColor: C.teal + '22', fill: true, tension: .3 }, { label: 'Target', data: Array(A.months.length + (done ? 1 : 0)).fill(240), borderColor: C.red, borderDash: [4, 4], pointRadius: 0 }] } });
        bar('an-sla', A.months, A.slaCompliance, A.slaCompliance.map(v => v >= 90 ? C.green : v >= 60 ? C.amber : C.red), { scales: { y: { beginAtZero: true, max: 100 } } });
        U().chart('an-parts', { type: 'line', data: { labels: D.consumption.months, datasets: Object.entries(D.consumption.series).map(([p, d], i) => ({ label: p, data: d, borderColor: [C.amber, C.red, C.blue, C.green, C.violet][i], pointRadius: 2, tension: .3 })) } });
        bar('an-short', D.consumption.months, D.consumption.shortageEvents, C.amber);
        const wf = { Available: 0, Assigned: 0, 'Off duty': 0, 'On leave': 0 };
        S.engineers.forEach(e => { if (e.onLeave) wf['On leave']++; else if (!sel.onShift(e, S.clock)) wf['Off duty']++; else wf[e.availability === 'Assigned' ? 'Assigned' : 'Available']++; });
        bar('an-wf', Object.keys(wf), Object.values(wf), [C.green, C.blue, C.grey, C.grey]);
        bar('an-cmp', D.complaintChannels.map(c => c.replace(' / IVRS', '')), D.complaintChannels.map(c => S.complaints.filter(x => x.channel === c).length), C.blue);
        bar('an-repeat', Object.keys(A.repeatFailures), Object.values(A.repeatFailures), C.red);
      }
    };
  };

  /* ---------- Settings ---------- */
  V.settings = function () {
    const { btn, esc, select } = U(); const started = GO.S.sim.started;
    const html = head('Settings', 'Demo configuration. All data in this prototype is simulated.') +
      '<div class="set-grid"><section class="panel"><header><h3>Simulation</h3></header>' +
      select('setThreshold', [[5400, '01:30:00'], [8100, '02:15:00 (default)'], [10800, '03:00:00']], CFG.sla.escalationThresholdSec, 'Escalation threshold') +
      (started ? '<p class="fine">Reset the demo to apply a new threshold.</p>' : '') +
      '<p>Restoration target: <span class="mono">' + fmt().dur(CFG.sla.targetSec) + '</span> · At-risk from ' + Math.round(CFG.sla.atRiskPct * 100) + '% of target.</p>' +
      '<div class="btns">' + btn('Reset demo data', 'sim-reset', '', '', 'rotate-ccw') + '</div></section>' +
      '<section class="panel"><header><h3>Data sources &amp; limits</h3></header><ul class="plain">' +
      '<li>Base map: © OpenStreetMap contributors, © CARTO. Optional imagery © Esri. Terrain: AWS Terrain Tiles.</li>' +
      '<li>Thillai Nagar demo area centre ' + CFG.pilotArea.center.join(', ') + ' is approximate. ' + esc(CFG.pilotArea.note) + '</li>' +
      '<li>Transformers, substations, feeders, stores, engineers, consumers and complaints are simulated or fictional. Nothing represents live TNEB / TNPDCL data.</li>' +
      '<li>AI agents are scripted. No model calls, messages or field actions are made.</li></ul></section></div>';
    return { html };
  };

  /* ---------- Incident report (printable) ---------- */
  V.reportHtml = function (incId) {
    const { esc } = U(); const S = GO.S; const sel = GO.sel; const inc = sel.inc(incId);
    if (!inc) return null;
    const css = 'body{font:14px/1.5 Inter,"IBM Plex Sans",system-ui,sans-serif;color:#0f1b2a;max-width:860px;margin:32px auto;padding:0 24px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:28px 0 8px;border-bottom:1px solid #cdd6e0;padding-bottom:4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d5dde6;padding:6px 8px;text-align:left;vertical-align:top;font-size:13px}th{background:#eef2f6}.tag{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:600}.conf{background:#d9f7ec;color:#0b6b4c}.hyp{background:#fff1d6;color:#7a4b00}.mono{font-family:"JetBrains Mono",monospace}.banner{background:#fff1d6;border:1px solid #f0c36d;padding:8px 12px;border-radius:6px;margin:12px 0}@media print{button{display:none}}';
    const row = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>';
    if (inc.historic) {
      return '<!doctype html><html><head><meta charset="utf-8"><title>Incident report ' + inc.id + '</title><style>' + css + '</style></head><body><button onclick="print()">Print</button><h1>Incident report — ' + inc.id + '</h1><div class="banner">Simulated demonstration record — not TNEB data.</div><table>' +
        row('Transformer', inc.trId) + row('Type', esc(inc.type)) + row('Confirmed cause', '<span class="tag conf">Confirmed</span> ' + esc(inc.confirmedCause)) + row('Date', inc.date + ' ' + inc.detectedAt) + row('Restoration time', inc.durationMin + ' min') + row('Engineer', esc(inc.assigned.join(', '))) + row('SLA', inc.slaMet ? 'Met' : 'Breached') + '</table></body></html>';
    }
    const tr = sel.tr(inc.trId); const wo = sel.woForIncident(inc.id); const sla = sel.sla(inc); const v = sel.verification(inc);
    const ev = S.activity.filter(a => a.ref && (a.ref.id === inc.id || a.ref.incident === inc.id || a.ref.id === inc.trId)).slice().reverse();
    const parts = sel.reservationsFor(inc.id);
    return '<!doctype html><html><head><meta charset="utf-8"><title>Incident report ' + inc.id + '</title><style>' + css + '</style></head><body>' +
      '<button onclick="print()">Print</button><h1>GridOps AI — Incident report ' + inc.id + '</h1><p>' + (inc.resolvedAt ? 'Final report' : '<strong>Interim report</strong> — incident still open') + ' · generated at simulated time ' + fmt().clock(S.clock) + ' on ' + CFG.demoDate + '</p>' +
      '<div class="banner">Proposed demonstration. All equipment, people, readings and AI outputs are simulated. <span class="tag conf">Confirmed</span> marks facts verified by people in the field; <span class="tag hyp">AI hypothesis</span> marks unverified AI output.</div>' +
      '<h2>Incident identification</h2><table>' + row('Incident', inc.id) + row('Transformer', tr.id + ' · ' + tr.capacityKVA + ' kVA · ' + esc(tr.location)) + row('Type / severity', esc(inc.type) + ' · ' + inc.severity) + row('Detected', fmt().clock(inc.detectedAt)) + row('Affected consumers', inc.affected) + '</table>' +
      '<h2>Fault summary</h2><p>Protection trip on ' + tr.id + ' after a rise in oil and winding temperature under overload with oil below the minimum mark.</p>' +
      '<h2>Sensor evidence</h2><table>' + row('Oil temperature at trip', '108 °C (demo alarm 100 °C)') + row('Winding temperature at trip', '125 °C (demo alarm 118 °C)') + row('Load before trip', '115%') + row('Oil level', '22% of gauge (min 30%)') + row('LV output', '0 V after trip') + '</table>' +
      '<h2>AI investigation</h2><p><span class="tag hyp">AI hypothesis</span> Possible causes: sustained overloading, low oil level, cooling system problem. Root cause was not confirmed by the AI.</p>' +
      '<h2>Confirmed diagnosis</h2><p>' + (inc.diagnosis.status === 'Confirmed' ? '<span class="tag conf">Confirmed</span> ' + esc(inc.diagnosis.finding) + ' — by ' + esc(inc.diagnosis.by) + ' at ' + fmt().clock(inc.diagnosis.at) : '<span class="tag hyp">Not yet confirmed</span>') + '</p>' +
      '<h2>Maintenance history</h2><table><tr><th>Date</th><th>Type</th><th>Notes</th></tr>' + S.maintenance.filter(m => m.trId === tr.id).map(m => '<tr><td class="mono">' + m.date + '</td><td>' + esc(m.type) + '</td><td>' + esc(m.observations) + '</td></tr>').join('') + '</table>' +
      '<h2>Spare parts</h2>' + (parts.length ? '<table><tr><th>Reservation</th><th>Part</th><th>Qty</th><th>From</th><th>Status</th></tr>' + parts.map(r => '<tr><td class="mono">' + r.id + '</td><td class="mono">' + r.partNo + '</td><td>' + r.qty + '</td><td>' + sel.station(r.stationId).short + '</td><td>' + r.status + '</td></tr>').join('') + '</table>' : '<p>None reserved.</p>') +
      '<h2>Assigned repair crew</h2><p>' + (wo && wo.crew.length ? wo.crew.map(id => esc(sel.eng(id).name) + ' (' + esc(sel.eng(id).role) + ')').join(', ') + ' — fictional' : 'Not assigned') + '</p>' +
      '<h2>Restoration timeline</h2><table><tr><th>Time</th><th>Category</th><th>Event</th></tr>' + ev.map(a => '<tr><td class="mono">' + fmt().clock(a.t) + '</td><td>' + a.cat + '</td><td>' + esc(a.text) + '</td></tr>').join('') + '</table>' +
      '<h2>Escalation events</h2>' + (S.escalations.filter(e => e.incidentId === inc.id).map(e => '<p><strong>' + e.id + '</strong> at ' + fmt().clock(e.at) + ': ' + esc(e.issue) + ' Blocker: ' + esc(e.blocker) + '. Action: ' + esc(e.recommended) + ' Status: ' + esc(e.status) + '.</p>').join('') || '<p>None.</p>') +
      '<h2>Final resolution</h2><table>' + v.checks.map(c => row(esc(c.label), (c.ok ? '✔ ' : '✖ ') + esc(c.value))).join('') + row('Outage duration', fmt().dur(sla.elapsed)) + row('SLA', sla.label) + row('Status', inc.resolvedAt ? 'Closed at ' + fmt().clock(inc.resolvedAt) : esc(v.status)) + '</table></body></html>';
  };
})();
