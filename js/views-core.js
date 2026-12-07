/* GridOps AI — core views */
(function () {
  const GO = window.GridOps;
  const D = window.GRIDOPS_DATA;
  const CFG = window.GRIDOPS_CONFIG;
  const U = () => GO.U;
  const V = GO.V = GO.V || {};
  const fmt = () => GO.fmt;

  /* ---------- telemetry helpers ---------- */
  V.teleLevel = function (k, v) {
    const T = D.thresholds;
    if (v == null) return 'off';
    if (k === 'oilTemp' || k === 'windingTemp') return v >= T[k].alarm ? 'crit' : v >= T[k].warn ? 'warn' : 'ok';
    if (k === 'load') return v >= T.load.alarm ? 'crit' : v >= T.load.warn ? 'warn' : 'ok';
    if (k === 'voltage') return v === 0 ? 'crit' : (v < T.voltage.low || v > T.voltage.high) ? 'warn' : 'ok';
    if (k === 'oilLevel') return v < T.oilLevel.min ? 'crit' : v < T.oilLevel.min + 8 ? 'warn' : 'ok';
    return 'ok';
  };
  V.oilLevelLabel = (v) => v == null ? 'Unavailable' : v < D.thresholds.oilLevel.min ? 'Below Minimum' : v < D.thresholds.oilLevel.min + 8 ? 'Low' : 'Normal';
  V.teleTiles = function (t) {
    const { esc, icon } = U();
    if (!t.telemetry.online) return U().stateBox('offline', 'Sensor offline', 'Telemetry unavailable since ' + fmt().clock(t.telemetry.updatedAt) + '. Values are not estimated. Dispatch a field check or restore the telemetry unit (see WO-2026-0140).');
    const tl = t.telemetry; const lv = (k) => V.teleLevel(k, tl[k]);
    const ic = { ok: 'circle-check', warn: 'triangle-alert', crit: 'octagon-alert', off: 'circle-help' };
    const tile = (k, label, val, sub) => '<div class="tile tl-' + lv(k) + '"><span class="tile-l">' + label + '</span><span class="tile-v">' + icon(ic[lv(k)]) + val + '</span>' + (sub ? '<span class="tile-s">' + esc(sub) + '</span>' : '') + '</div>';
    return '<div class="tiles">' +
      tile('oilTemp', 'Oil temperature', tl.oilTemp + '°C') +
      tile('windingTemp', 'Winding temperature', tl.windingTemp + '°C') +
      tile('load', 'Load', tl.load + '%', tl.loadNote) +
      tile('oilLevel', 'Oil level', V.oilLevelLabel(tl.oilLevel), tl.oilLevel + '% of gauge') +
      tile('voltage', 'Voltage (LV)', tl.voltage + ' V') +
      '<div class="tile tl-' + (tl.protection === 'Normal' ? 'ok' : 'crit') + '"><span class="tile-l">Protection</span><span class="tile-v">' + icon(tl.protection === 'Normal' ? 'shield-check' : 'shield-alert') + esc(tl.protection) + '</span></div>' +
      '</div><p class="fine">Updated ' + fmt().clock(tl.updatedAt) + ' (simulated). Thresholds are demo values for this simulated unit, not universal limits.</p>';
  };

  /* ---------- dashboard ---------- */
  V.dashKpis = function () {
    const { icon, esc } = U(); const k = GO.sel.kpis(); const b = GO.baseKpi || k; const ui = GO.ui;
    const delta = (key) => { const d = k[key] - b[key]; return d ? '<span class="kpi-trend">' + (d > 0 ? '▲ ' : '▼ ') + Math.abs(d) + ' since 10:15</span>' : ''; };
    const card = (key, label, ic, stat, statCls, action, pressed) =>
      '<button type="button" class="kpi kpi-' + statCls + (pressed ? ' is-on' : '') + '" data-action="' + action + '" aria-pressed="' + (pressed ? 'true' : 'false') + '">' +
      '<span class="kpi-ic">' + icon(ic) + '</span><span class="kpi-v">' + k[key].toLocaleString('en-IN') + '</span><span class="kpi-l">' + esc(label) + '</span>' +
      '<span class="kpi-s"><span class="dot d-' + statCls + '"></span>' + esc(stat) + '</span>' + delta(key) + '</button>';
    return '<div class="kpis" role="group" aria-label="Key metrics (simulated)">' +
      card('total', 'Total transformers', 'boxes', k.offline ? k.offline + ' telemetry offline' : 'All reporting', k.offline ? 'off' : 'ok', 'kpi-filter" data-f="', !ui.mapFilter) +
      card('healthy', 'Healthy', 'circle-check', 'Within demo limits', 'ok', 'kpi-filter" data-f="healthy', ui.mapFilter === 'healthy') +
      card('warning', 'Warning', 'triangle-alert', k.warning ? 'Needs watching' : 'None', k.warning ? 'warn' : 'ok', 'kpi-filter" data-f="warning', ui.mapFilter === 'warning') +
      card('critical', 'Critical', 'octagon-alert', k.critical ? 'Action required' : 'None', k.critical ? 'crit' : 'ok', 'kpi-filter" data-f="critical', ui.mapFilter === 'critical') +
      card('activeOutages', 'Active outages', 'zap-off', k.activeOutages ? 'Open incident' : 'No outage', k.activeOutages ? 'crit' : 'ok', 'goto-incidents') +
      card('affected', 'Affected consumers', 'users', k.affected ? 'Without supply' : 'All supplied', k.affected ? 'crit' : 'ok', 'focus-incident') +
      card('onDuty', 'Engineers on duty', 'hard-hat', 'At ' + fmt().clock(GO.S.clock).slice(0, 5), 'info', 'goto-workforce') +
      card('openWOs', 'Open work orders', 'clipboard-list', 'Incl. planned work', 'info', 'goto-incidents') +
      '</div>';
  };

  V.mapUI = function () {
    const M = GO.Map; const { icon, esc } = U();
    const b = (act, ic, label, pressed, dis) => '<button type="button" class="mbtn" data-action="' + act + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' + (pressed != null ? ' aria-pressed="' + pressed + '"' : '') + (dis ? ' disabled' : '') + '>' + icon(ic) + '</button>';
    const inc = GO.sel.liveIncident();
    const layer = (k, label, disabledNote) => '<label class="lyr' + (disabledNote ? ' is-disabled' : '') + '"><input type="checkbox" data-action="layer" data-layer="' + k + '"' + (M.layers[k] ? ' checked' : '') + (disabledNote ? ' disabled' : '') + '><span>' + esc(label) + '</span>' + (disabledNote ? '<em>' + esc(disabledNote) + '</em>' : '') + '</label>';
    return '<div class="map-areas">' +
      '<button type="button" class="chip" data-action="map-hosur">' + icon('map') + 'Hosur</button>' +
      '<button type="button" class="chip chip-accent" data-action="map-pilot">' + icon('crosshair') + 'Thillai Nagar</button>' +
      '<button type="button" class="chip" data-action="focus-incident"' + (inc && !inc.resolvedAt ? '' : ' disabled') + '>' + icon('siren') + 'Focus incident</button></div>' +
      '<div class="map-ctrls" role="toolbar" aria-label="Map controls">' +
      b('map-zoom-in', 'plus', 'Zoom in') + b('map-zoom-out', 'minus', 'Zoom out') + b('map-reset', 'rotate-ccw', 'Reset camera') +
      '<button type="button" class="mbtn mbtn-txt" data-action="map-3d" aria-pressed="' + M.is3d + '" title="Toggle 2D / 3D">' + (M.is3d ? '3D' : '2D') + '</button>' +
      b('map-sat', 'satellite', M.satellite ? 'Standard map' : 'Satellite imagery', M.satellite) +
      b('map-terrain', 'mountain', 'Terrain elevation', M.terrain, !M.is3d) +
      b('map-layers', 'layers', 'Layers', GO.ui.layersOpen) + '</div>' +
      (GO.ui.layersOpen ? '<div class="map-layers" role="group" aria-label="Map layers"><strong>Layers</strong>' +
        layer('transformers', 'Transformers (sim)') + layer('substations', 'Substations (sim)') + layer('network', '11 kV feeders (schematic)') +
        layer('consumers', 'Affected consumers') + layer('outages', 'Active outages') + layer('engineers', 'Field engineers (fictional)') +
        layer('inventory', 'Inventory locations (sim)') +
        '<label class="lyr is-disabled"><input type="checkbox" disabled><span>Real EB assets</span><em>Not available — no verified public data</em></label>' +
        '<label class="lyr is-disabled"><input type="checkbox" disabled><span>Ward boundaries</span><em>Not available in this base map</em></label></div>' : '') +
      '<div class="map-legend" aria-label="Legend"><span><b class="lg lg-ok"></b>Healthy</span><span><b class="lg lg-warn">!</b>Warning</span><span><b class="lg lg-crit">!!</b>Critical</span><span><b class="lg lg-off">×</b>Offline</span>' +
      '<span class="lg-note">Equipment, feeders and crews are simulated. Demo area outline is approximate.</span></div>';
  };

  V.dashPanels = function () {
    const { esc, icon, badge, chartBox, stateBox } = U(); const S = GO.S; const sel = GO.sel;
    const act = sel.activeIncidents(); const live = sel.liveIncident();
    const alerts = S.activity.filter(a => ['CRITICAL', 'WARNING', 'SLA', 'APPROVAL'].includes(a.cat)).slice(0, 6);
    const wo = live ? sel.woForIncident(live.id) : null;
    const W = GO.consts.WO_STATES;
    const crew = { Available: 0, Assigned: 0, 'Off Duty': 0, 'On Leave': 0 };
    S.engineers.forEach(e => { if (e.onLeave) crew['On Leave']++; else if (!sel.onShift(e, S.clock)) crew['Off Duty']++; else crew[e.availability === 'Assigned' ? 'Assigned' : 'Available']++; });
    const maxCrew = Math.max(1, ...Object.values(crew));
    let html = '<div class="panels">';
    html += '<section class="panel"><header><h3>Active incidents</h3><button class="link" data-action="goto-incidents">All incidents</button></header>' +
      (act.length ? '<ul class="list">' + act.map(i => { const sla = sel.sla(i); return '<li><button type="button" class="row-btn" data-action="select-incident" data-id="' + i.id + '"><span class="mono">' + i.id + '</span><span>' + esc(i.trId) + ' · ' + esc(i.type) + '</span>' + badge(sel.incidentStatus(i)) + badge(sla.label, 'SLA ' + sla.label) + '</button></li>'; }).join('') + '</ul>'
        : stateBox('empty', 'No active incidents', 'The demo area is running normally. Start “Simulate transformer failure” to walk through an outage.')) + '</section>';
    html += '<section class="panel"><header><h3>Transformer health</h3>' + U().sim() + '</header>' + chartBox('ch-health', 170, 'Transformer health distribution') + '</section>';
    html += '<section class="panel"><header><h3>Recent alerts</h3></header>' + (alerts.length ? '<ul class="list alerts">' + alerts.map(a => '<li><button type="button" class="row-btn" data-action="feed-open" data-id="' + a.id + '"><span class="mono">' + fmt().clock(a.t) + '</span><span class="cat c-' + a.cat + '">' + a.cat + '</span><span>' + esc(a.text) + '</span></button></li>').join('') + '</ul>' : stateBox('empty', 'No alerts', 'Nothing needs attention.')) + '</section>';
    html += '<section class="panel"><header><h3>Repair progress</h3></header>' + (wo ? V.woStepper(wo, true) : stateBox('empty', 'No repair work order', live ? 'A work order is created once the field diagnosis confirms what to repair.' : 'Outage work orders will appear here.')) + '</section>';
    html += '<section class="panel"><header><h3>Crew availability</h3><button class="link" data-action="goto-workforce">Workforce</button></header><div class="bars">' +
      Object.entries(crew).map(([k, v]) => '<div class="bar-row"><span>' + k + '</span><div class="bar"><i style="width:' + (v / maxCrew * 100) + '%" class="bar-' + (k === 'Available' ? 'ok' : k === 'Assigned' ? 'info' : 'muted') + '"></i></div><b>' + v + '</b></div>').join('') + '</div><p class="fine">Fictional roster. Shift status at ' + fmt().clock(S.clock).slice(0, 5) + '.</p></section>';
    html += '<section class="panel"><header><h3>SLA risk</h3><button class="link" data-action="goto-sla">SLA monitor</button></header>' + (live && !live.historic ? V.slaBar(live) : stateBox('empty', 'No SLA clocks running', 'SLA tracking starts when an outage incident opens.')) + '</section>';
    html += '<section class="panel"><header><h3>Complaints by channel</h3><button class="link" data-action="goto-complaints">Complaints</button></header>' + chartBox('ch-cmp-dash', 170, 'Customer complaints by channel') + '</section>';
    html += '</div>';
    return {
      html, after() {
        const k = sel.kpis(); const C = U().C;
        U().chart('ch-health', { type: 'doughnut', data: { labels: ['Healthy', 'Warning', 'Critical', 'Offline'], datasets: [{ data: [k.healthy, k.warning, k.critical, k.offline], backgroundColor: [C.green, C.amber, C.red, C.grey], borderColor: '#111F30', borderWidth: 2 }] }, options: { cutout: '64%', plugins: { legend: { position: 'right' } } } });
        const ch = D.complaintChannels; const counts = ch.map(c => S.complaints.filter(x => !x.historic && x.channel === c).length);
        U().chart('ch-cmp-dash', { type: 'bar', data: { labels: ch.map(c => c.replace(' / IVRS', '')), datasets: [{ label: 'Today (sim)', data: counts, backgroundColor: C.blue, borderRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
      }
    };
  };

  V.slaBar = function (inc) {
    const sla = GO.sel.sla(inc); const pct = Math.min(1, sla.pct);
    const thr = CFG.sla.escalationThresholdSec / sla.target;
    return '<div class="sla"><div class="sla-top"><span class="mono big" data-elapsed="' + inc.id + '">' + fmt().dur(sla.elapsed) + '</span><span>of ' + fmt().dur(sla.target) + ' target</span>' + U().badge(sla.label, 'SLA ' + sla.label) + '</div>' +
      '<div class="sla-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct * 100) + '" aria-label="SLA elapsed"><i class="sla-fill s-' + (sla.label === 'On Track' || sla.label === 'Met' ? 'ok' : sla.label === 'At Risk' ? 'warn' : 'crit') + '" style="width:' + (pct * 100) + '%"></i>' +
      '<b class="sla-mark" style="left:' + (CFG.sla.atRiskPct * 100) + '%" title="At-risk point"></b><b class="sla-mark esc" style="left:' + (thr * 100) + '%" title="Escalation threshold"></b></div>' +
      '<div class="sla-legend"><span>At risk from ' + fmt().dur(sla.target * CFG.sla.atRiskPct) + '</span><span>Escalation at ' + fmt().dur(CFG.sla.escalationThresholdSec) + '</span></div></div>';
  };

  V.woStepper = function (wo, compact) {
    const W = GO.consts.WO_STATES; const cur = W.indexOf(wo.state);
    const list = compact ? W.slice(Math.max(0, cur - 2), Math.min(W.length, cur + 3)) : W;
    return '<div class="wo-head"><span class="mono">' + wo.id + '</span><span>' + U().esc(wo.title) + '</span></div><ol class="stepper' + (compact ? ' compact' : '') + '">' + list.map(s => {
      const i = W.indexOf(s); const h = wo.history.find(x => x.state === s);
      return '<li class="' + (i < cur ? 'done' : i === cur ? 'now' : '') + '"><span class="st-dot" aria-hidden="true"></span><span class="st-name">' + s + '</span><span class="st-t mono">' + (h ? fmt().clock(h.at).slice(0, 5) : '') + '</span>' + (i === cur ? '<span class="sr-only">(current)</span>' : '') + '</li>';
    }).join('') + '</ol>';
  };

  /* ---------- context panel ---------- */
  V.ctx = function () {
    const s = GO.ui.sel;
    let body;
    if (!s) body = V.ctxOverview();
    else if (s.type === 'transformer') body = V.ctxTransformer(s.id);
    else if (s.type === 'incident') body = V.ctxIncident(s.id);
    else if (s.type === 'engineer') body = V.ctxEngineer(s.id);
    else if (s.type === 'part') body = V.ctxPart(s.id);
    else if (s.type === 'station') body = V.ctxStation(s.id);
    else if (s.type === 'agent') body = V.ctxAgent(s.id);
    else body = V.ctxOverview();
    return '<div class="ctx-head"><button type="button" class="icon-btn ctx-close" data-action="ctx-close" aria-label="Close details panel">' + U().icon('x') + '</button>' +
      (s ? '<button type="button" class="link" data-action="ctx-clear">' + U().icon('arrow-left') + 'Overview</button>' : '') + '</div>' + body;
  };

  V.approvalsList = function () {
    const { esc, btn } = U(); const p = GO.sel.pendingApprovals();
    if (!p.length) return '<p class="fine">No approvals waiting.</p>';
    return '<ul class="approvals">' + p.map(a => '<li><strong>' + esc(a.title) + '</strong><p>' + esc(a.detail) + '</p><span class="fine">Requested ' + fmt().clock(a.requestedAt) + '</span><div class="btns">' +
      btn('Approve', 'approve', 'data-id="' + a.id + '"', 'btn-primary btn-sm', 'check') + btn('Reject', 'reject', 'data-id="' + a.id + '"', 'btn-sm btn-ghost', 'x') + '</div></li>').join('') + '</ul>';
  };

  V.ctxOverview = function () {
    const { esc, kv, icon } = U(); const k = GO.sel.kpis();
    return '<section class="ctx-sec"><h2>Demo area overview</h2><p class="lede">' + esc(CFG.pilotArea.name) + ', Hosur — ' + esc(CFG.org) + '</p>' +
      kv([['Transformers', String(k.total) + ' (simulated)'], ['Status', k.healthy + ' healthy · ' + k.warning + ' warning · ' + k.critical + ' critical · ' + k.offline + ' offline'], ['Active outages', String(k.activeOutages)], ['Engineers on duty', String(k.onDuty)]]) +
      '<p class="fine">' + icon('info') + ' ' + esc(CFG.pilotArea.note) + '</p></section>' +
      '<section class="ctx-sec"><h3>Waiting for approval</h3>' + V.approvalsList() + '</section>' +
      '<section class="ctx-sec"><h3>Get started</h3><ol class="howto"><li>Select a transformer marker on the map.</li><li>Press <strong>Simulate transformer failure</strong> in the header.</li><li>Approve each supervisor step as it appears.</li></ol></section>';
  };

  V.ctxTransformer = function (id) {
    const { esc, kv, badge, btn, chartBox } = U(); const t = GO.sel.tr(id);
    const incs = GO.S.incidents.filter(i => i.trId === id);
    const live = incs.find(i => !i.historic && !i.resolvedAt);
    return '<section class="ctx-sec"><div class="ctx-title"><h2 class="mono">' + t.id + '</h2>' + badge(t.status) + (t.pendingVerification ? badge('Pending', 'Pending verification') : '') + '</div>' +
      kv([['Location', esc(t.location)], ['Capacity', t.capacityKVA + ' kVA, ' + t.ratio], ['Connected consumers', String(t.consumers)], ['Feeder', esc(D.feeders[t.feeder].name)], ['Substation', t.substation + ' (simulated)'], ['Make / installed', esc(t.make) + ' · ' + t.installYear]]) +
      '<div class="btns">' + btn('Investigate with AI', 'investigate', 'data-id="' + id + '"', t.status === 'critical' ? 'btn-primary' : '', 'sparkles') + btn('Digital twin', 'open-twin', 'data-id="' + id + '"', '', 'cpu') + btn('Maintenance', 'open-maint', 'data-id="' + id + '"', 'btn-ghost', 'history') + '</div></section>' +
      '<section class="ctx-sec"><h3>Live telemetry ' + U().sim() + '</h3>' + V.teleTiles(t) + (t.telemetry.online ? chartBox('ch-ctx-oil', 110, 'Oil temperature last 24 hours') : '') + '</section>' +
      '<section class="ctx-sec"><h3>Related incidents</h3>' + (incs.length ? '<ul class="list">' + incs.map(i => '<li><button type="button" class="row-btn" data-action="select-incident" data-id="' + i.id + '"><span class="mono">' + i.id + '</span><span>' + esc(i.type) + '</span>' + badge(GO.sel.incidentStatus(i)) + '</button></li>').join('') + '</ul>' : '<p class="fine">No incidents recorded for this asset.</p>') + '</section>' +
      (live ? '' : '');
  };
  V.ctxAfter = function () {
    const s = GO.ui.sel; if (!s || s.type !== 'transformer') return;
    const t = GO.sel.tr(s.id); if (!t.telemetry.online) return;
    const h = t.history; const n = Math.min(h.t.length, 60); const C = U().C;
    U().chart('ch-ctx-oil', { type: 'line', data: { labels: h.t.slice(-n).map(x => fmt().clock(x).slice(0, 5)), datasets: [
      { label: 'Oil °C', data: h.oilTemp.slice(-n), borderColor: C.amber, borderWidth: 1.5, pointRadius: 0, tension: .3 },
      { label: 'Alarm (demo)', data: Array(n).fill(D.thresholds.oilTemp.alarm), borderColor: C.red, borderDash: [4, 4], borderWidth: 1, pointRadius: 0 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 4 } }, y: { suggestedMin: 30, suggestedMax: 115 } } } });
  };

  V.ctxIncident = function (id) {
    const { esc, kv, badge, btn } = U(); const i = GO.sel.inc(id); if (!i) return V.ctxOverview();
    const sla = GO.sel.sla(i);
    return '<section class="ctx-sec"><div class="ctx-title"><h2 class="mono">' + i.id + '</h2>' + badge(i.severity) + badge(GO.sel.incidentStatus(i)) + '</div>' +
      kv([['Transformer', '<button class="link" data-action="select-tr" data-id="' + i.trId + '">' + i.trId + '</button>'], ['Type', esc(i.type)], ['Detected', i.historic ? i.date + ' ' + i.detectedAt : fmt().clock(i.detectedAt)], ['Affected consumers', String(i.affected)],
        ['Diagnosis', i.historic ? esc(i.confirmedCause) + ' (confirmed)' : (i.diagnosis.status === 'Confirmed' ? 'Confirmed by field inspection' : 'Hypothesis — not yet confirmed')]]) +
      (i.historic ? kv([['Duration', i.durationMin + ' min'], ['SLA', sla.label]]) : V.slaBar(i)) +
      '<div class="btns">' + btn('Open incident', 'open-incident', 'data-id="' + i.id + '"', 'btn-primary', 'external-link') + (!i.historic ? btn('AI investigation', 'investigate', 'data-id="' + i.trId + '"', '', 'sparkles') : '') + btn('Report', 'report', 'data-id="' + i.id + '"', 'btn-ghost', 'file-text') + '</div></section>' +
      (!i.historic ? '<section class="ctx-sec"><h3>Waiting for approval</h3>' + V.approvalsList() + '</section>' : '');
  };

  V.ctxEngineer = function (id) {
    const { esc, kv, badge, btn } = U(); const e = GO.sel.eng(id); const S = GO.S;
    const onShift = GO.sel.onShift(e, S.clock); const sh = D.shifts[e.shift];
    const live = GO.sel.liveIncident();
    let elig = '';
    if (live && !live.resolvedAt) {
      const rec = GO.sel.recommend('lead'); const ex = rec.excluded.find(r => r.e.id === id); const ok = rec.eligible.find(r => r.e.id === id);
      elig = '<section class="ctx-sec"><h3>Eligibility for ' + live.id + '</h3>' + (ok ? '<p>' + badge('Approved', 'Eligible') + ' ETA about ' + ok.eta + ' min</p>' : '<ul class="reasons">' + (ex ? ex.reasons.map(r => '<li>' + esc(r) + '</li>').join('') : '<li>Already on this incident</li>') + '</ul>') + '</section>';
    }
    return '<section class="ctx-sec"><div class="ctx-title"><h2>' + esc(e.name) + '</h2>' + badge(e.onLeave ? 'On Leave' : onShift ? e.availability : 'Off Duty') + '</div><p class="lede">' + esc(e.role) + (e.alias ? ' · ' + esc(e.alias) : '') + ' · fictional</p>' +
      kv([['Employee ID', '<span class="mono">' + e.id + '</span>'], ['Experience', e.experience + ' years'], ['Qualification', esc(e.qualification)], ['Skills', e.skills.map(esc).join(', ')],
        ['Safety authorization', esc(e.safety.level) + ' · valid till ' + e.safety.validTill + (e.safety.validTill < CFG.demoDate ? ' <b class="txt-crit">(expired)</b>' : '')],
        ['Shift', e.shift + ' ' + sh.start + ':00–' + sh.end + ':00'], ['Assignment', esc(e.assignment || '—')], ['Zone', esc(e.zone)], ['Relevant cases', String(e.relevantCases)]]) +
      (e.pastIncidents.length ? '<h3>Past incidents</h3><ul class="plain">' + e.pastIncidents.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') +
      '<div class="btns">' + btn('Workforce page', 'goto-workforce', '', 'btn-ghost', 'users') + '</div></section>' + elig;
  };

  V.ctxPart = function (no) {
    const { esc, kv, btn } = U(); const p = GO.sel.part(no); const S = GO.S; const live = GO.sel.liveIncident();
    return '<section class="ctx-sec"><div class="ctx-title"><h2 class="mono">' + esc(no) + '</h2></div><p class="lede">' + esc(p.name) + '</p>' +
      kv([['Compatibility', esc(p.compat)], ['Reorder level', String(p.reorder) + ' per store'], ['Alternative', p.alt ? '<button class="link" data-action="select-part" data-id="' + p.alt + '">' + p.alt + '</button>' : '—']]) +
      '<h3>Stock by station ' + U().sim() + '</h3><ul class="list">' + D.stations.map(st => { const s = S.stock[st.id][no]; return '<li class="row-flex"><span>' + esc(st.short) + '</span><span class="mono">' + s.available + ' avail · ' + s.reserved + ' rsv</span>' +
        (live && !live.resolvedAt ? btn('Reserve', 'reserve', 'data-st="' + st.id + '" data-part="' + no + '"', 'btn-sm', 'lock') : '') + '</li>'; }).join('') + '</ul>' +
      '<div class="btns">' + btn('Open inventory', 'goto-inventory', 'data-part="' + no + '"', 'btn-ghost', 'package') + '</div></section>';
  };

  V.ctxStation = function (id) {
    const { esc, kv } = U(); const st = GO.sel.station(id); const S = GO.S;
    return '<section class="ctx-sec"><div class="ctx-title"><h2>' + esc(st.short) + '</h2></div><p class="lede">' + esc(st.name) + ' (simulated)</p>' +
      kv([['Road distance', st.roadKm + ' km (demo)'], ['Estimated delivery', st.etaMin + ' min (demo)'], ['Role', st.responsible ? 'Responsible store for the demo area' : 'Division store']]) +
      U().table(['Part', 'Avail.', 'Rsv.'], D.parts.map(p => { const s = S.stock[id][p.partNo]; return '<tr class="' + (s.available <= p.reorder ? 'row-warn' : '') + '"><td><button class="link mono" data-action="select-part" data-id="' + p.partNo + '">' + p.partNo + '</button></td><td>' + s.available + '</td><td>' + s.reserved + '</td></tr>'; })) + '</section>';
  };

  V.ctxAgent = function (id) {
    const { esc, kv, badge } = U(); const a = GO.S.agents[id]; if (!a) return V.ctxOverview();
    return '<section class="ctx-sec"><div class="ctx-title"><h2>' + esc(a.name) + '</h2>' + badge(a.status) + '</div><p class="lede">' + esc(a.purpose) + '</p>' +
      kv([['Assigned incident', a.incident || '—'], ['Last execution', a.lastRun ? fmt().clock(a.lastRun) : '—'], ['Tool calls', String(a.toolCalls)], ['Execution time', a.durationMs ? (a.durationMs / 1000).toFixed(1) + ' s' : '—']]) +
      '<h3>Input</h3><p class="mono-block">' + esc(a.input) + '</p><h3>Output</h3><p class="mono-block">' + esc(a.output) + '</p>' +
      '<h3>Tools</h3><p>' + a.tools.map(t => '<code>' + esc(t) + '</code>').join(' ') + '</p>' +
      '<h3>Related evidence</h3>' + (a.evidence.length ? '<ul class="plain">' + a.evidence.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>' : '<p class="fine">None yet.</p>') +
      '<h3>Errors</h3><p class="fine">' + esc(a.error || 'None') + '</p><p class="fine">Agent behaviour is scripted mock data — no live AI calls are made.</p></section>';
  };

  /* ---------- Grid / digital twin ---------- */
  V.componentCondition = function (t, cid) {
    const live = GO.S.incidents.find(i => !i.historic && !i.resolvedAt && i.trId === t.id);
    if (!t.telemetry.online && cid === 'protection') return ['off', 'Telemetry unit not reporting'];
    if (t.id === 'TR-003') {
      if (live) {
        if (cid === 'oli') return live.repairComplete ? ['ok', 'Replaced today (OLI-250-A)'] : ['crit', 'Float damaged — reading unreliable'];
        if (cid === 'tank') return live.repairComplete ? ['ok', 'Gasket replaced, oil topped up'] : ['warn', 'Oil seepage at indicator flange'];
        if (cid === 'protection') return t.telemetry.protection === 'Normal' ? ['ok', 'Reset after repair'] : ['crit', 'Tripped on overtemperature'];
        if (cid === 'windings') return live.blocker && !live.blockerCleared ? ['warn', 'Insulation resistance under test'] : (live.repairComplete ? ['ok', 'IR test acceptable'] : ['warn', 'Overheated — test before re-energizing']);
      }
      if (cid === 'cooling') return ['warn', 'Dusty radiator fins noted 15 Aug'];
      if (cid === 'oli' && t.status !== 'healthy') return ['warn', 'Reading below minimum'];
    }
    const recs = GO.S.maintenance.filter(m => m.trId === t.id && m.components.includes(cid) && m.status !== 'Completed');
    if (recs.length) return ['warn', recs[0].observations];
    return ['ok', 'No issues recorded'];
  };

  V.schematic = function (t) {
    const c = (id) => V.componentCondition(t, id)[0];
    const sel = GO.ui.component;
    const g = (id, label, inner) => '<g class="cmp c-' + c(id) + (sel === id ? ' is-sel' : '') + '" data-action="select-comp" data-id="' + id + '" tabindex="0" role="button" aria-label="' + label + ', ' + V.componentCondition(t, id)[1] + '">' + inner + '<title>' + label + '</title></g>';
    return '<svg class="schematic" viewBox="0 0 420 300" aria-label="Transformer component schematic (simplified)">' +
      g('cooling', 'Cooling radiators', '<g>' + [0, 1, 2, 3].map(i => '<rect x="' + (52 + i * 10) + '" y="120" width="6" height="120" rx="2"/>').join('') + [0, 1, 2, 3].map(i => '<rect x="' + (338 + i * 10) + '" y="120" width="6" height="120" rx="2"/>').join('') + '</g>') +
      g('tank', 'Main tank', '<rect x="100" y="100" width="230" height="160" rx="8"/>') +
      g('windings', 'Windings', '<g><rect x="140" y="140" width="60" height="90" rx="6"/><rect x="230" y="140" width="60" height="90" rx="6"/><path d="M150 155h40M150 170h40M150 185h40M150 200h40M150 215h40M240 155h40M240 170h40M240 185h40M240 200h40M240 215h40"/></g>') +
      g('hvb', 'HV bushings', '<g>' + [150, 205, 260].map(x => '<rect x="' + x + '" y="40" width="16" height="60" rx="4"/><circle cx="' + (x + 8) + '" cy="36" r="6"/>').join('') + '</g>') +
      g('lvb', 'LV bushings', '<g>' + [130, 160, 260, 290].map(x => '<rect x="' + x + '" y="72" width="12" height="28" rx="3"/>').join('') + '</g>') +
      g('oli', 'Oil-level indicator', '<g><circle cx="315" cy="125" r="16"/><path d="M315 125l8-8"/></g>') +
      g('breather', 'Silica-gel breather', '<rect x="108" y="190" width="18" height="40" rx="4"/>') +
      g('protection', 'Protection devices', '<g><rect x="20" y="40" width="70" height="50" rx="6"/><path d="M35 65h40M55 50v30"/></g>') +
      '<text x="210" y="290" text-anchor="middle" class="sch-note">Simplified schematic — select a component</text></svg>';
  };

  V.grid = function () {
    const { esc, badge, chartBox, kv, btn, stateBox, icon } = U(); const S = GO.S; const ui = GO.ui;
    const t = GO.sel.tr(ui.twinTr) || S.transformers[2];
    const comp = D.components.find(c => c.id === ui.component) || D.components[0];
    const cond = V.componentCondition(t, comp.id);
    const mrecs = S.maintenance.filter(m => m.trId === t.id && m.components.includes(comp.id));
    const list = S.transformers.map(x => '<tr class="' + (x.id === t.id ? 'is-sel' : '') + '"><td><button class="link mono" data-action="twin" data-id="' + x.id + '">' + x.id + '</button></td><td>' + badge(x.status) + '</td><td class="num">' + (x.telemetry.load == null ? '—' : x.telemetry.load + '%') + '</td><td class="num">' + (x.telemetry.oilTemp == null ? '—' : x.telemetry.oilTemp + '°') + '</td></tr>');
    const html = '<div class="page-head"><div><h1>Grid &amp; digital twin</h1><p class="lede">Equipment condition and 24-hour telemetry for each simulated transformer.</p></div></div>' +
      '<div class="twin">' +
      '<section class="panel twin-list"><header><h3>Transformers</h3>' + U().sim() + '</header>' + U().table(['ID', 'Status', 'Load', 'Oil'], list) + '</section>' +
      '<div class="twin-main">' +
      '<section class="panel"><header><div class="ctx-title"><h2 class="mono">' + t.id + '</h2>' + badge(t.status) + '</div><div class="btns">' + btn('Investigate with AI', 'investigate', 'data-id="' + t.id + '"', t.status === 'critical' ? 'btn-primary' : '', 'sparkles') + btn('Show on map', 'select-tr', 'data-id="' + t.id + '" data-goto="1"', 'btn-ghost', 'map-pin') + '</div></header>' +
      '<div class="twin-top"><div>' + kv([['Transformer ID', t.id], ['Location', esc(t.location)], ['Capacity', t.capacityKVA + ' kVA'], ['Status', esc(t.status[0].toUpperCase() + t.status.slice(1))], ['Connected consumers', String(t.consumers)], ['Cooling', t.cooling]]) + '</div><div>' + V.teleTiles(t) + '</div></div></section>' +
      (t.telemetry.online || t.history.oilTemp.some(v => v != null) ? '<section class="panel"><header><h3>Telemetry — last 24 hours ' + U().sim() + '</h3><span class="fine">Dashed lines: demo thresholds for this simulated unit</span></header><div class="charts5">' +
        chartBox('ch-oil', 170, 'Oil temperature') + chartBox('ch-wdg', 170, 'Winding temperature') + chartBox('ch-load', 170, 'Load percentage') + chartBox('ch-volt', 170, 'LV voltage') + chartBox('ch-lvl', 170, 'Oil level') + '</div>' +
        (!t.telemetry.online ? stateBox('offline', 'Data gap', 'Last 4.5 hours missing — telemetry unit not reporting. Gaps are shown as breaks, not filled in.') : '') + '</section>'
        : '<section class="panel">' + stateBox('error', 'Missing historical data', 'No telemetry history is available for this asset.') + '</section>') +
      '<section class="panel"><header><h3>Equipment components</h3></header><div class="twin-comp">' + V.schematic(t) +
      '<div class="comp-detail"><h3>' + esc(comp.name) + ' <span class="mono fine">' + comp.code + '</span></h3><p>' + badge(cond[0] === 'ok' ? 'healthy' : cond[0] === 'warn' ? 'warning' : cond[0] === 'crit' ? 'critical' : 'offline', cond[0] === 'ok' ? 'Normal' : cond[0] === 'warn' ? 'Attention' : cond[0] === 'crit' ? 'Fault' : 'Unknown') + ' ' + esc(cond[1]) + '</p>' +
      '<h4>Maintenance &amp; replacement records</h4>' + (mrecs.length ? '<ul class="plain">' + mrecs.map(m => '<li><span class="mono">' + m.date + '</span> · ' + esc(m.type) + ' · ' + esc(m.engineer) + (m.replaced !== '—' ? ' · <strong>Replaced:</strong> ' + esc(m.replaced) : '') + '<br><span class="fine">' + esc(m.observations) + '</span></li>').join('') + '</ul>' : '<p class="fine">No records for this component.</p>') +
      '<div class="comp-pick" role="group" aria-label="Choose component">' + D.components.map(c => '<button type="button" class="chip' + (c.id === comp.id ? ' is-on' : '') + '" data-action="select-comp" data-id="' + c.id + '">' + esc(c.name) + '</button>').join('') + '</div></div></div></section>' +
      '</div></div>';
    return {
      html, after() {
        const h = t.history; const labels = h.t.map(x => fmt().clock(x).slice(0, 5)); const C = U().C; const T = D.thresholds; const n = labels.length;
        const line = (id, key, color, unit, lines, opts) => U().chart(id, { type: 'line', data: { labels, datasets: [{ label: unit, data: h[key], borderColor: color, backgroundColor: color + '22', fill: true, borderWidth: 1.6, pointRadius: 0, tension: .25, spanGaps: false }]
          .concat(lines.map(([v, lbl, col]) => ({ label: lbl, data: Array(n).fill(v), borderColor: col, borderDash: [4, 4], borderWidth: 1, pointRadius: 0, fill: false }))) },
          options: Object.assign({ plugins: { legend: { display: true, position: 'bottom' }, title: { display: true, text: unit, align: 'start', color: '#F4F7FB', font: { weight: 600 } } }, scales: { x: { ticks: { maxTicksLimit: 6 } } } }, opts || {}) });
        line('ch-oil', 'oilTemp', C.amber, 'Oil temperature (°C)', [[T.oilTemp.warn, 'Warning (demo)', C.amber], [T.oilTemp.alarm, 'Alarm (demo)', C.red]]);
        line('ch-wdg', 'windingTemp', C.violet, 'Winding temperature (°C)', [[T.windingTemp.warn, 'Warning (demo)', C.amber], [T.windingTemp.alarm, 'Alarm (demo)', C.red]]);
        line('ch-load', 'load', C.blue, 'Load (% of rating)', [[T.load.alarm, 'Rated load', C.red]]);
        line('ch-volt', 'voltage', C.teal, 'LV voltage (V)', [[T.voltage.low, 'Low limit (demo)', C.amber], [T.voltage.high, 'High limit (demo)', C.amber]], { scales: { x: { ticks: { maxTicksLimit: 6 } }, y: { suggestedMin: 0, suggestedMax: 470 } } });
        line('ch-lvl', 'oilLevel', C.green, 'Oil level (% of gauge)', [[T.oilLevel.min, 'Minimum mark', C.red]], { scales: { x: { ticks: { maxTicksLimit: 6 } }, y: { suggestedMin: 0, suggestedMax: 80 } } });
      }
    };
  };

  /* ---------- AI investigation modal ---------- */
  const INV_STEPS = ['Collecting sensor data', 'Analyzing abnormal readings', 'Retrieving maintenance records', 'Comparing historical incidents', 'Evaluating possible root causes', 'Preparing investigation report'];
  V.investigation = function (trId) {
    const { esc, badge, stateBox, btn, icon } = U(); const S = GO.S; const t = GO.sel.tr(trId);
    const inc = S.incidents.find(i => !i.historic && i.trId === trId);
    const head = '<div class="modal-title"><h2 id="modal-h">AI investigation — <span class="mono">' + trId + '</span></h2>' + badge(t.status) + '</div>';
    if (!t.telemetry.online) return head + stateBox('offline', 'Sensor offline', 'The Fault Diagnosis Agent needs recent telemetry. TR-017 has not reported since 05:45, so no analysis was run. Restore telemetry or request a field check.');
    if (!inc) {
      const notes = S.maintenance.filter(m => m.trId === trId && m.status !== 'Completed');
      return head + stateBox(t.status === 'warning' ? 'warn' : 'info', t.status === 'warning' ? 'Watch-level condition — no incident open' : 'No active anomaly',
        t.status === 'warning' ? 'Readings are near demo warning thresholds. An investigation runs automatically if an alarm or trip occurs.' : 'Telemetry is within demo thresholds. Nothing to investigate.') +
        (notes.length ? '<h3>Open maintenance notes</h3><ul class="plain">' + notes.map(m => '<li><span class="mono">' + m.date + '</span> ' + esc(m.observations) + '</li>').join('') + '</ul>' : '');
    }
    const inv = S.investigation; const k = inv.step;
    const tab = GO.ui.invTab || 'result';
    let steps = '<ol class="inv-steps">' + INV_STEPS.map((s, i) => {
      const done = k >= i + 1; const now = !done && inv.status === 'running' && k === i;
      return '<li class="' + (done ? 'done' : now ? 'now' : '') + '"><span class="mono">0' + (i + 1) + '</span><span>' + s + '</span><span class="inv-st">' + (done ? icon('check') + 'Done' : now ? '<span class="spin" aria-hidden="true"></span>Running' : 'Pending') + '</span></li>';
    }).join('') + '</ol>';
    if (inv.status === 'idle') steps += '<div class="btns">' + btn('Run investigation', 'run-investigation', '', 'btn-primary', 'play') + '</div>';
    if (inv.status !== 'complete') return head + '<p class="lede">Deterministic, scripted analysis on simulated data. No live AI calls are made.</p>' + steps;

    const dg = inc.diagnosis;
    const tabs = [['result', 'Result'], ['explain', 'Explainability'], ['timeline', 'Agent timeline']];
    let body = '';
    if (tab === 'result') {
      body = '<div class="inv-result"><div class="kv-row"><span>Incident severity</span>' + badge('Critical') + '</div>' +
        '<h3>Possible causes <span class="fine">(hypotheses, unranked by probability)</span></h3><ol class="plain num"><li>Sustained overloading</li><li>Low oil level</li><li>Cooling system problem</li></ol>' +
        '<h3>Supporting evidence</h3><ul class="plain"><li>Load stayed above the rated level for about 9 minutes before the trip (peak 115%).</li><li>Oil temperature rose from 82 °C to 108 °C in 12 minutes.</li><li>A low-oil warning was recorded on 20 Oct 2026; the indicator gasket was reused on 12 Jun 2026.</li></ul>' +
        '<h3>Root cause</h3><p class="' + (dg.status === 'Confirmed' ? 'confirmed' : 'hypo') + '">' + (dg.status === 'Confirmed' ? icon('badge-check') + '<strong>Confirmed by field inspection</strong> (' + esc(dg.by) + ', ' + fmt().clock(dg.at) + '): ' + esc(dg.finding) : icon('circle-help') + '<strong>Not yet confirmed.</strong> AI output is a hypothesis until an authorized field inspection.') + '</p>' +
        '<h3>Recommended action</h3><p>Authorized field inspection and equipment testing (oil level, gasket, indicator, insulation resistance) before any re-energization.</p></div>';
    } else if (tab === 'explain') {
      body = '<div class="explain">' +
        '<section><h4>' + icon('activity') + 'Sensor evidence</h4><ul class="plain"><li>Oil 108 °C (demo alarm 100 °C)</li><li>Winding 125 °C (demo alarm 118 °C)</li><li>Load 115% — last value before trip</li><li>Oil level 22% of gauge (minimum 30%)</li><li>Protection trip at 10:30:02; LV output 0 V</li></ul></section>' +
        '<section><h4>' + icon('history') + 'Maintenance evidence</h4><ul class="plain"><li>MNT-1003 · 12 Jun — indicator replaced, gasket reused</li><li>MNT-1004 · 15 Aug — dusty radiator fins</li><li>MNT-1005 · 20 Oct — high-temperature and low-oil warnings</li></ul></section>' +
        '<section><h4>' + icon('git-compare') + 'Historical incident matches</h4><ul class="plain">' + D.similarCases.map(c => '<li><span class="mono">' + c.id + '</span> (' + c.trId + ') — ' + esc(c.signature) + '. <em>' + esc(c.match) + '.</em></li>').join('') + '</ul></section>' +
        '<section><h4>' + icon('database') + 'Data quality</h4><ul class="plain"><li>24 h telemetry: 96 of 96 readings present</li><li>Oil-level sensor is a float gauge; damaged float makes the last readings less reliable</li><li>Load data from the DT meter at 15-min resolution</li></ul></section>' +
        '<section><h4>' + icon('circle-help') + 'Missing information</h4><ul class="plain"><li>No recent dissolved-gas or oil BDV test</li><li>No thermal image</li><li>No insulation resistance measurement yet</li></ul></section>' +
        '<section><h4>' + icon('flag') + 'Diagnosis status</h4><p>' + (dg.status === 'Confirmed' ? 'Confirmed in the field at ' + fmt().clock(dg.at) + '.' : 'Hypothesis. No confidence percentage is shown — causes are unverified until inspection.') + '</p><h4>Next steps</h4><ol class="plain num"><li>Isolate and earth under permit-to-work</li><li>Inspect indicator, gasket and oil level</li><li>Test insulation resistance before re-energizing</li></ol></section></div>';
    } else {
      const ev = S.activity.filter(a => a.ref && a.ref.id === inc.id && ['AI', 'SYSTEM', 'CRITICAL'].includes(a.cat)).slice().reverse();
      body = '<ol class="timeline">' + ev.map(a => '<li><span class="mono">' + fmt().clock(a.t) + '</span><span class="cat c-' + a.cat + '">' + a.cat + '</span><span>' + esc(a.text) + '</span></li>').join('') + '</ol><p class="fine">All times are simulated.</p>';
    }
    return head + steps + '<div class="tabs" role="tablist">' + tabs.map(([id, l]) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="tab' + (tab === id ? ' is-on' : '') + '" data-action="inv-tab" data-id="' + id + '">' + l + '</button>').join('') + '</div>' + body +
      '<div class="btns modal-foot">' + btn('Open incident', 'open-incident', 'data-id="' + inc.id + '"', 'btn-primary', 'external-link') + btn('Agent workflow', 'goto-agents', '', '', 'workflow') + '</div>';
  };

  /* ---------- AI operations centre ---------- */
  const NODES = [
    ['orchestrator', 380, 40], ['comms', 640, 40],
    ['maintenance', 130, 120], ['fault', 380, 120], ['impact', 630, 120],
    ['planning', 380, 200], ['inventory', 250, 280], ['workforce', 510, 280],
    ['logistics', 110, 360], ['wo', 380, 360], ['monitoring', 380, 440], ['escalation', 380, 520], ['restoration', 380, 600]
  ];
  const EDGES = [['orchestrator', 'maintenance'], ['orchestrator', 'fault'], ['orchestrator', 'impact'], ['orchestrator', 'comms'], ['maintenance', 'fault'], ['impact', 'fault'],
    ['fault', 'planning'], ['planning', 'inventory'], ['planning', 'workforce'], ['inventory', 'logistics'], ['inventory', 'wo'], ['workforce', 'wo'], ['logistics', 'wo'],
    ['wo', 'monitoring'], ['monitoring', 'escalation'], ['escalation', 'restoration']];

  V.agentGraph = function () {
    const S = GO.S; const pos = {}; NODES.forEach(([id, x, y]) => pos[id] = [x, y]);
    const live = GO.sel.liveIncident(); const wo = live ? GO.sel.woForIncident(live.id) : null;
    const status = (id) => id === 'wo' ? (wo ? (wo.state === 'Closed' ? 'Completed' : 'Running') : 'Idle') : S.agents[id].status;
    const cls = (st) => ({ Idle: 'idle', Running: 'run', Completed: 'done', 'Waiting for Approval': 'wait', Failed: 'fail' }[st] || 'idle');
    const W = 176, H = 46;
    const edges = EDGES.map(([a, b]) => {
      const [x1, y1] = pos[a], [x2, y2] = pos[b]; const active = status(a) !== 'Idle' && status(b) !== 'Idle';
      const sy = y1 === y2 ? y1 : y1 + H / 2, ey = y1 === y2 ? y2 : y2 - H / 2;
      const sx = y1 === y2 ? (x2 > x1 ? x1 + W / 2 : x1 - W / 2) : x1, ex = y1 === y2 ? (x2 > x1 ? x2 - W / 2 : x2 + W / 2) : x2;
      const my = (sy + ey) / 2;
      return '<path class="edge' + (active ? ' on' : '') + '" d="M' + sx + ' ' + sy + ' C' + sx + ' ' + my + ' ' + ex + ' ' + my + ' ' + ex + ' ' + ey + '"/>';
    }).join('');
    const nodes = NODES.map(([id, x, y]) => {
      const st = status(id); const name = id === 'wo' ? (wo ? 'Work order ' + wo.id : 'Work order') : S.agents[id].name.replace(' Agent', '');
      const sub = id === 'wo' ? (wo ? wo.state : 'Not created') : st;
      const selected = GO.ui.sel && GO.ui.sel.type === 'agent' && GO.ui.sel.id === id;
      return '<g class="node n-' + cls(st) + (selected ? ' is-sel' : '') + '" transform="translate(' + (x - W / 2) + ' ' + (y - H / 2) + ')"' + (id === 'wo' ? ' data-action="open-incident" data-id="' + (live ? live.id : '') + '"' : ' data-action="select-agent" data-id="' + id + '"') + ' tabindex="0" role="button" aria-label="' + name + ': ' + sub + '">' +
        '<rect width="' + W + '" height="' + H + '" rx="8"/><text x="12" y="19" class="n-name">' + U().esc(name) + '</text><text x="12" y="35" class="n-sub">' + U().esc(sub) + '</text>' + (st === 'Running' ? '<circle cx="' + (W - 14) + '" cy="14" r="4" class="n-pulse"/>' : '') + '</g>';
    }).join('');
    return '<svg class="agraph" viewBox="0 0 760 640" role="group" aria-label="Agent execution graph">' + edges + nodes + '</svg>';
  };

  V.agents = function () {
    const { esc, badge, stateBox } = U(); const S = GO.S; const live = GO.sel.liveIncident();
    const cards = Object.values(S.agents).map(a => '<button type="button" class="agent-card' + (GO.ui.sel && GO.ui.sel.id === a.id ? ' is-sel' : '') + '" data-action="select-agent" data-id="' + a.id + '">' +
      '<span class="ac-top"><strong>' + esc(a.name) + '</strong>' + badge(a.status) + '</span><span class="ac-p">' + esc(a.purpose) + '</span>' +
      '<span class="ac-meta"><span>Last run <b class="mono">' + (a.lastRun ? fmt().clock(a.lastRun) : '—') + '</b></span><span>Incident <b class="mono">' + (a.incident || '—') + '</b></span><span>Tool calls <b class="mono">' + a.toolCalls + '</b></span><span>Duration <b class="mono">' + (a.durationMs ? (a.durationMs / 1000).toFixed(1) + ' s' : '—') + '</b></span></span></button>').join('');
    const html = '<div class="page-head"><div><h1>AI Operations Centre</h1><p class="lede">How the orchestrator and specialist agents coordinate an incident. Agents run on scripted mock data; safety-critical steps wait for a person to approve.</p></div></div>' +
      '<div class="agents-layout"><section class="panel"><header><h3>Execution graph' + (live ? ' — <span class="mono">' + live.id + '</span>' : '') + '</h3><div class="legend-inline">' + ['Idle', 'Running', 'Completed', 'Waiting for Approval', 'Failed'].map(s => badge(s)).join('') + '</div></header>' +
      (live ? V.agentGraph() + '<p class="fine">Inventory and workforce planning run in parallel once repair requirements are confirmed. Select a node for its input, output and evidence.</p>' : stateBox('empty', 'No incident selected', 'Start “Simulate transformer failure” to watch agents execute for INC-2026-001.', U().btn('Simulate transformer failure', 'sim-start', '', 'btn-primary', 'play'))) +
      '</section><section class="agent-cards">' + cards + '</section></div>';
    return { html };
  };
})();
