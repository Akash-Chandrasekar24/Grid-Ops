/* GridOps AI — application shell: routing, rendering, events, search, activity feed. */
(function () {
  const GO = window.GridOps;
  const D = window.GRIDOPS_DATA;
  const CFG = window.GRIDOPS_CONFIG;
  const U = GO.U, V = GO.V, A = GO.A, sel = GO.sel, fmt = GO.fmt;
  const $ = (s, r) => (r || document).querySelector(s);

  const NAV = [
    ['dashboard', 'Dashboard', 'layout-dashboard'], ['grid', 'Grid', 'cpu'], ['incidents', 'Incidents', 'siren'], ['agents', 'AI Agents', 'workflow'],
    ['inventory', 'Inventory', 'package'], ['workforce', 'Workforce', 'hard-hat'], ['maintenance', 'Maintenance', 'history'], ['complaints', 'Complaints', 'messages-square'],
    ['sla', 'SLA & Escalation', 'timer'], ['analytics', 'Analytics', 'chart-column'], ['settings', 'Settings', 'settings']
  ];
  const FEED_CATS = ['ALL', 'CRITICAL', 'WARNING', 'SYSTEM', 'AI', 'WORKFORCE', 'APPROVAL', 'FIELD', 'INVENTORY', 'SLA', 'CUSTOMER'];

  /* ---------- static shell ---------- */
  function shell() {
    $('#sidebar').innerHTML = '<ul>' + NAV.map(([id, label, ic]) => '<li><button type="button" class="nav-btn" data-action="nav" data-id="' + id + '">' + U.icon(ic) + '<span>' + label + '</span><b class="nav-count" data-count="' + id + '"></b></button></li>').join('') + '</ul>' +
      '<div class="side-foot"><span class="simtag">Demo · simulated data</span><span class="fine">TNEB / TNPDCL proposal</span></div>';
  }

  /* ---------- header ---------- */
  function renderHeader() {
    const s = GO.S.sim; const Sim = GO.Sim;
    const pending = sel.pendingApprovals().length;
    const k = sel.kpis();
    const alertN = pending + k.critical;
    let sim;
    if (!s.started || s.finished) {
      sim = '<button type="button" class="btn btn-primary btn-sim" data-action="sim-start">' + U.icon(s.finished ? 'rotate-ccw' : 'zap') + '<span>' + (s.finished ? 'Run the failure demo again' : 'Simulate transformer failure') + '</span></button>';
    } else {
      sim = '<div class="simctl" role="group" aria-label="Simulation controls">' +
        (s.playing ? '<button type="button" class="icon-btn" data-action="sim-pause" aria-label="Pause">' + U.icon('pause') + '</button>' : '<button type="button" class="icon-btn" data-action="sim-resume" aria-label="Resume">' + U.icon('play') + '</button>') +
        '<button type="button" class="icon-btn" data-action="sim-next" aria-label="Next step"' + (s.gate ? ' aria-disabled="true"' : '') + '>' + U.icon('skip-forward') + '</button>' +
        '<button type="button" class="icon-btn" data-action="sim-reset" aria-label="Reset demo">' + U.icon('rotate-ccw') + '</button>' +
        '<div class="speed" role="radiogroup" aria-label="Speed">' + CFG.sim.speeds.map(x => '<button type="button" role="radio" aria-checked="' + (s.speed === x) + '" class="' + (s.speed === x ? 'is-on' : '') + '" data-action="sim-speed" data-id="' + x + '">' + x + '×</button>').join('') + '</div></div>';
    }
    $('#hdr-sim').innerHTML = sim;
    $('#hdr-clock').innerHTML = '<span class="mono" data-clock>' + fmt.clock(GO.S.clock) + '</span><span class="fine">Sim time</span>';
    $('#hdr-alerts').innerHTML = '<button type="button" class="icon-btn bell" data-action="alerts" aria-label="Alerts and approvals, ' + alertN + ' need attention" aria-expanded="' + !!GO.ui.alertsOpen + '">' + U.icon('bell') + (alertN ? '<b class="bell-n">' + alertN + '</b>' : '') + '</button>' +
      (GO.ui.alertsOpen ? '<div class="pop" role="dialog" aria-label="Alerts"><h3>Approvals</h3>' + V.approvalsList() + '<h3>Critical assets</h3>' +
        (k.critical ? '<ul class="plain">' + GO.S.transformers.filter(t => t.status === 'critical').map(t => '<li><button class="link" data-action="select-tr" data-id="' + t.id + '" data-goto="1">' + t.id + ' — critical</button></li>').join('') + '</ul>' : '<p class="fine">None.</p>') + '</div>' : '');
  }

  function renderSimStrip() {
    const s = GO.S.sim; const el = $('#simstrip');
    if (!s.started) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    const stages = GO.Sim.STAGES;
    const gateA = s.gate ? sel.pendingApprovals().find(a => a.type === s.gate) : null;
    el.innerHTML = '<div class="strip"><ol class="stages" aria-label="Demo stages">' + stages.map((n, i) => '<li class="' + (i + 1 < s.stage ? 'done' : i + 1 === s.stage ? 'now' : '') + '" title="' + n + '"><span class="mono">' + String(i + 1).padStart(2, '0') + '</span><span class="stage-n">' + n + '</span></li>').join('') + '</ol>' +
      '<div class="strip-now" aria-live="polite"><span class="' + (s.playing ? 'live-dot' : 'paused-dot') + '" aria-hidden="true"></span><strong>' + U.esc(s.label) + '</strong>' + (s.playing ? '' : s.finished ? '' : '<span class="fine">Paused</span>') + '</div>' +
      (s.gate ? '<div class="gate" role="alert">' + U.icon('hand') + '<div><strong>Supervisor approval needed</strong><span>' + U.esc(gateA ? gateA.title + ' — ' + gateA.detail : 'The approval request was rejected. Submit a new request (e.g. assign a crew on the Workforce page) to continue.') + '</span></div>' +
        (gateA ? U.btn('Approve', 'approve', 'data-id="' + gateA.id + '"', 'btn-primary btn-sm', 'check') + U.btn('Reject', 'reject', 'data-id="' + gateA.id + '"', 'btn-ghost btn-sm', 'x') : U.btn('Open workforce', 'goto-workforce', '', 'btn-sm', 'users')) + '</div>' : '') +
      (s.finished ? '<div class="gate gate-ok">' + U.icon('badge-check') + '<div><strong>Demo complete</strong><span>TR-003 restored and verified. Review the report and updated metrics.</span></div>' + U.btn('Open incident report', 'report', 'data-id="INC-2026-001"', 'btn-primary btn-sm', 'file-text') + '</div>' : '') + '</div>';
  }

  /* ---------- feed ---------- */
  function renderFeed() {
    const ui = GO.ui; const f = ui.feedFilter;
    const items = GO.S.activity.filter(a => f === 'ALL' || a.cat === f).slice(0, 80);
    $('#feed').className = 'feed' + (ui.feedCollapsed ? ' is-collapsed' : '');
    $('#feed').innerHTML = '<div class="feed-head"><h2>Live activity</h2><div class="chips chips-sm" role="group" aria-label="Filter activity">' + FEED_CATS.map(c => '<button type="button" class="chip' + (f === c ? ' is-on' : '') + '" data-action="feed-filter" data-id="' + c + '" aria-pressed="' + (f === c) + '">' + (c === 'ALL' ? 'All' : c[0] + c.slice(1).toLowerCase()) + '</button>').join('') + '</div>' +
      '<button type="button" class="icon-btn" data-action="feed-toggle" aria-label="' + (ui.feedCollapsed ? 'Expand' : 'Collapse') + ' activity feed" aria-expanded="' + !ui.feedCollapsed + '">' + U.icon(ui.feedCollapsed ? 'chevron-up' : 'chevron-down') + '</button></div>' +
      (ui.feedCollapsed ? '' : '<ul class="feed-list">' + (items.length ? items.map(a => '<li><button type="button" class="feed-row" data-action="feed-open" data-id="' + a.id + '"><span class="mono">' + fmt.clock(a.t) + '</span><span class="cat c-' + a.cat + '">' + a.cat + '</span><span class="feed-t">' + U.esc(a.text) + '</span><span class="mono feed-ref">' + (a.ref ? (a.ref.incident || (a.ref.type === 'incident' ? a.ref.id : a.ref.id)) || '' : '') + '</span><span class="feed-st">' + U.esc(a.status) + '</span></button></li>').join('') : '<li class="fine">No events in this category yet.</li>') + '</ul>');
  }

  /* ---------- main views ---------- */
  function renderView() {
    const ui = GO.ui;
    document.querySelectorAll('.nav-btn').forEach(b => { const on = b.dataset.id === ui.view; b.classList.toggle('is-on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const inc = sel.liveIncident();
    const counts = { incidents: sel.activeIncidents().length, workforce: sel.pendingApprovals().filter(a => a.type === 'assignment' || a.type === 'specialist').length, sla: GO.S.escalations.filter(e => e.status !== 'Resolved').length };
    document.querySelectorAll('[data-count]').forEach(b => { const n = counts[b.dataset.count]; b.textContent = n ? n : ''; });
    const dash = $('#view-dashboard'), other = $('#view-other');
    let after = [];
    if (ui.view === 'dashboard') {
      dash.hidden = false; other.hidden = true; other.innerHTML = '';
      $('#dash-kpis').innerHTML = V.dashKpis();
      $('#map-ui').innerHTML = V.mapUI();
      const p = V.dashPanels(); $('#dash-panels').innerHTML = p.html; after.push(p.after);
    } else {
      dash.hidden = true; other.hidden = false;
      const fn = V[ui.view] || V.settings; const r = fn();
      other.innerHTML = r.html; if (r.after) after.push(r.after);
    }
    $('#ctx').innerHTML = V.ctx(); after.push(V.ctxAfter);
    return after;
  }

  function renderModal() {
    const root = $('#modal-root'); const m = GO.modal;
    if (!m.id) { root.innerHTML = ''; document.body.classList.remove('has-modal'); return; }
    let body = '';
    if (m.id === 'investigate') body = V.investigation(m.args.trId);
    root.innerHTML = '<div class="modal-back" data-action="modal-close"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-h"><button type="button" class="icon-btn modal-x" data-action="modal-close" aria-label="Close">' + U.icon('x') + '</button>' + body + '</div>';
    document.body.classList.add('has-modal');
  }

  function render(kind) {
    if (kind === 'tick') {
      document.querySelectorAll('[data-clock]').forEach(el => el.textContent = fmt.clock(GO.S.clock));
      document.querySelectorAll('[data-elapsed]').forEach(el => { const i = sel.inc(el.dataset.elapsed); if (i) el.textContent = fmt.dur(sel.sla(i).elapsed); });
      GO.Map.tick();
      return;
    }
    const main = $('#main'); const scroll = main.scrollTop; const ctxScroll = $('#ctx').scrollTop;
    const ae = document.activeElement; const focusId = ae && ae.id; const selStart = ae && ae.selectionStart;
    const focusAction = ae && !focusId && ae.dataset ? [ae.dataset.action, ae.dataset.id] : null;
    renderHeader(); renderSimStrip();
    const afters = renderView(); renderFeed(); renderModal();
    U.sweepCharts(); afters.forEach(f => f && f());
    GO.Map.sync();
    if (window.lucide) window.lucide.createIcons();
    main.scrollTop = scroll; $('#ctx').scrollTop = ctxScroll;
    document.getElementById('app').classList.toggle('ctx-open', !!GO.ui.ctxOpen);
    document.getElementById('app').classList.toggle('nav-open', !!GO.ui.navOpen);
    if (focusId) { const el = document.getElementById(focusId); if (el && el !== document.activeElement) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) { } } }
    else if (focusAction && focusAction[0]) { const el = document.querySelector('[data-action="' + focusAction[0] + '"]' + (focusAction[1] ? '[data-id="' + focusAction[1] + '"]' : '')); if (el) el.focus({ preventScroll: true }); }
    if (GO.modal.id && !$('#modal-root').contains(document.activeElement)) { const x = $('.modal-x'); if (x) x.focus({ preventScroll: true }); }
  }

  /* ---------- navigation helpers ---------- */
  function go(view) { GO.ui.view = view; GO.ui.navOpen = false; GO.emit(); $('#main').scrollTop = 0; if (view === 'dashboard') setTimeout(() => GO.Map.resize(), 30); }
  function selectThing(type, id, open) { GO.ui.sel = { type, id }; if (open !== false && window.innerWidth < 1280) GO.ui.ctxOpen = true; GO.emit(); }
  function openIncident(id) { GO.ui.selIncident = id; GO.ui.incidentTab = 'summary'; if (GO.ui.incidentFilter !== 'All' && sel.inc(id) && sel.inc(id).historic) GO.ui.incidentFilter = 'All'; selectThing('incident', id, false); go('incidents'); }

  GO.onSimEvent = function (ev, arg) {
    if (ev === 'focus') { GO.ui.sel = { type: 'transformer', id: arg.id }; if (GO.ui.view === 'dashboard') GO.Map.focusTr(arg.id); }
    if (ev === 'investigation-done') GO.toast('AI investigation report ready for TR-003', 'ok');
    if (ev === 'part') GO.ui.invPart = arg;
    if (ev === 'reset') { GO.baseKpi = sel.kpis(); GO.ui.sel = null; GO.ui.selIncident = null; GO.ui.mapFilter = null; GO.Map.reset(); }
    if (ev === 'finished') GO.toast('Demo complete — TR-003 restored and verified', 'ok');
  };

  /* ---------- actions ---------- */
  const handlers = {
    nav: (d) => go(d.id),
    'nav-toggle': () => { GO.ui.navOpen = !GO.ui.navOpen; GO.emit(); },
    'ctx-toggle': () => { GO.ui.ctxOpen = !GO.ui.ctxOpen; GO.emit(); },
    'ctx-close': () => { GO.ui.ctxOpen = false; GO.emit(); },
    'ctx-clear': () => { GO.ui.sel = null; GO.emit(); },
    noop: () => { },
    'sim-start': () => { if (GO.ui.view !== 'dashboard') go('dashboard'); GO.Map.pilot(); GO.Sim.start(); },
    'sim-pause': () => GO.Sim.pause(), 'sim-resume': () => GO.Sim.resume(), 'sim-next': () => GO.Sim.next(),
    'sim-reset': () => { GO.Sim.reset(); GO.toast('Demo reset to the healthy grid', 'ok'); },
    'sim-speed': (d) => GO.Sim.setSpeed(Number(d.id)),
    alerts: () => { GO.ui.alertsOpen = !GO.ui.alertsOpen; GO.emit(); },
    approve: (d) => { GO.result(A.approve(d.id)); },
    reject: (d) => { GO.result(A.reject(d.id)); },
    'kpi-filter': (d) => { GO.ui.mapFilter = d.f ? (GO.ui.mapFilter === d.f ? null : d.f) : null; GO.emit(); },
    'goto-incidents': () => { GO.ui.incidentFilter = 'Active'; go('incidents'); },
    'goto-workforce': () => go('workforce'), 'goto-sla': () => go('sla'), 'goto-complaints': () => go('complaints'), 'goto-agents': () => { U.closeModal(); go('agents'); },
    'goto-inventory': (d) => { if (d.part) GO.ui.invPart = d.part; go('inventory'); },
    'focus-incident': () => { const i = sel.liveIncident(); if (!i || i.resolvedAt) return GO.toast('No active outage to focus on.', 'warn'); if (GO.ui.view !== 'dashboard') go('dashboard'); GO.Map.layers.consumers = true; GO.Map.layers.outages = true; selectThing('transformer', i.trId); setTimeout(() => GO.Map.focusTr(i.trId), 60); },
    'select-tr': (d) => { selectThing('transformer', d.id); GO.ui.twinTr = d.id; if (d.goto) go('dashboard'); if (GO.ui.view === 'dashboard') setTimeout(() => GO.Map.focusTr(d.id), 40); GO.ui.alertsOpen = false; },
    'select-incident': (d) => selectThing('incident', d.id),
    'select-eng': (d) => selectThing('engineer', d.id),
    'select-part': (d) => { GO.ui.invPart = d.id; selectThing('part', d.id); },
    'select-station': (d) => selectThing('station', d.id),
    'select-agent': (d) => selectThing('agent', d.id),
    'open-incident': (d) => { U.closeModal(); if (d.id) openIncident(d.id); },
    'open-twin': (d) => { GO.ui.twinTr = d.id; go('grid'); },
    twin: (d) => { GO.ui.twinTr = d.id; GO.ui.sel = { type: 'transformer', id: d.id }; GO.emit(); },
    'open-maint': (d) => { GO.ui.mntTimelineTr = d.id; GO.ui.mntTr = d.id; go('maintenance'); },
    'mnt-tr': (d) => { GO.ui.mntTimelineTr = d.id; GO.emit(); },
    'select-comp': (d) => { GO.ui.component = d.id; GO.emit(); },
    investigate: (d) => { GO.ui.invTab = 'result'; U.openModal('investigate', { trId: d.id }); },
    'inv-tab': (d) => { GO.ui.invTab = d.id; GO.emit(); },
    'run-investigation': () => runInvestigation(),
    'modal-close': () => U.closeModal(),
    'inc-filter': (d) => { GO.ui.incidentFilter = d.id; GO.emit(); },
    'inc-tab': (d) => { GO.ui.incidentTab = d.id; GO.emit(); },
    'wo-advance': (d) => GO.result(A.transitionWO(d.id, d.to)),
    'wo-try': (d) => GO.result(A.transitionWO(d.id, $('#wo-target').value)),
    'repair-complete': () => GO.result(A.completeRepair('INC-2026-001')),
    'parts-install': () => { sel.reservationsFor('INC-2026-001').filter(r => r.status === 'Received').forEach(r => A.advanceReservation(r.id, 'Installed')); const left = sel.reservationsFor('INC-2026-001').filter(r => r.status !== 'Installed'); GO.result(left.length ? { ok: false, msg: left.length + ' part(s) are not on site yet.' } : { ok: true, msg: 'All parts installed — stock updated' }); },
    'safety-restore': () => GO.result(A.safetyRestore('INC-2026-001')),
    downstream: () => GO.result(A.investigateDownstream('INC-2026-001')),
    'downstream-found': () => { A.downstreamFound('INC-2026-001'); GO.result({ ok: true, msg: 'Finding recorded: LT fuse blown at DP-03-B' }); },
    'downstream-fix': () => GO.result(A.fixDownstream('INC-2026-001')),
    reserve: (d) => { const i = sel.liveIncident(); GO.result(A.reserve(d.st, d.part, (i && i.requirements.find(q => q.partNo === d.part) || { qty: 1 }).qty, i ? i.id : null)); },
    'rsv-next': (d) => GO.result(A.advanceReservation(d.id, d.to)),
    'rsv-cancel': (d) => GO.result(A.cancelReservation(d.id)),
    'show-stations': () => { GO.Map.layers.inventory = true; go('dashboard'); setTimeout(() => { if (GO.Map.ready) GO.Map.map.flyTo({ center: CFG.pilotArea.center, zoom: 11.4, pitch: 45, bearing: -20, speed: 1 }); }, 60); },
    'assign-crew': (d) => GO.result(A.requestAssignment('INC-2026-001', d.lead, d.sup ? [d.sup] : [])),
    reassign: (d) => GO.result(A.reassignLead('INC-2026-001', d.id)),
    'add-specialist': () => { const i = sel.liveIncident(); GO.result(i && !i.resolvedAt ? A.requestSpecialist(i.id) : { ok: false, msg: 'No active incident.' }); },
    'esc-act': (d) => GO.result(A.escalationAction(d.id, d.a)),
    'esc-check': () => {
      const i = sel.liveIncident(); if (!i || i.resolvedAt) return GO.toast('No active incident.', 'warn');
      const el = sel.sla(i).elapsed;
      if (el < CFG.sla.escalationThresholdSec) return GO.toast('No escalation: ' + fmt.dur(el) + ' elapsed, threshold ' + fmt.dur(CFG.sla.escalationThresholdSec) + '.', 'ok');
      GO.result(A.triggerEscalation(i.id, 'Repair completion delayed.'));
    },
    notify: () => GO.result(A.simulateNotification(GO.ui.notifyChannel, $('#notify-text').value)),
    report: (d) => openReport(d.id),
    'feed-filter': (d) => { GO.ui.feedFilter = d.id; GO.emit(); },
    'feed-toggle': () => { GO.ui.feedCollapsed = !GO.ui.feedCollapsed; GO.emit(); setTimeout(() => GO.Map.resize(), 50); },
    'feed-open': (d) => {
      const a = GO.S.activity.find(x => x.id === d.id); if (!a || !a.ref) return;
      const r = a.ref;
      if (r.type === 'incident' && r.id) openIncident(r.id);
      else if (r.type === 'transformer') { go('dashboard'); handlers['select-tr']({ id: r.id }); }
      else if (r.type === 'engineer') { selectThing('engineer', r.id); go('workforce'); }
      else if (r.type === 'part') { GO.ui.invPart = r.id; selectThing('part', r.id); go('inventory'); }
    },
    'map-hosur': () => GO.Map.reset(), 'map-pilot': () => GO.Map.pilot(), 'map-reset': () => GO.Map.reset(),
    'map-zoom-in': () => GO.Map.zoom(1), 'map-zoom-out': () => GO.Map.zoom(-1),
    'map-3d': () => { GO.Map.toggle3d(); GO.emit(); }, 'map-sat': () => { GO.Map.toggleSatellite(); GO.emit(); }, 'map-terrain': () => { GO.Map.toggleTerrain(); GO.emit(); },
    'map-layers': () => { GO.ui.layersOpen = !GO.ui.layersOpen; GO.emit(); },
    'map-retry': () => location.reload(),
    'search-go': (d) => { searchSelect(d.type, d.id); }
  };

  function runInvestigation() {
    const s = GO.S.sim; if (s.playing) return;
    const step = () => {
      if (GO.S.investigation.status === 'complete') return;
      const nx = GO.Sim.script[GO.S.sim.index]; if (!nx || nx.stage > 4) return;
      GO.Sim.next(); setTimeout(step, 650);
    };
    GO.Sim.prepare(); step();
  }

  function openReport(id) {
    const inc = id ? sel.inc(id) : sel.liveIncident();
    if (!inc) return GO.toast('No incident to report on yet. Start the simulation or pick an incident.', 'warn');
    const html = V.reportHtml(inc.id);
    const w = window.open('', '_blank');
    if (!w) return GO.toast('The browser blocked the report window. Allow pop-ups for this page.', 'err');
    w.document.open(); w.document.write(html); w.document.close();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) { if (GO.ui.alertsOpen && !e.target.closest('#hdr-alerts')) { GO.ui.alertsOpen = false; GO.emit(); } if (GO.ui.searchOpen && !e.target.closest('.search')) { GO.ui.searchOpen = false; renderSearch(); } return; }
    if (t.getAttribute('aria-disabled') === 'true' && t.dataset.action !== 'reserve' && t.dataset.action !== 'sim-next') return;
    const h = handlers[t.dataset.action];
    if (t.dataset.action === 'layer') return; // handled on change
    if (h) { e.preventDefault(); h(Object.assign({}, t.dataset)); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (GO.modal.id) U.closeModal(); else if (GO.ui.alertsOpen) { GO.ui.alertsOpen = false; GO.emit(); } else if (GO.ui.ctxOpen) { GO.ui.ctxOpen = false; GO.emit(); }
    }
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('g[data-action], svg [role=button]')) { e.preventDefault(); const h = handlers[t.dataset.action]; if (h) h(Object.assign({}, t.dataset)); }
    if (e.key === 'Tab' && GO.modal.id) {
      const f = Array.from(document.querySelectorAll('.modal button, .modal [tabindex="0"], .modal select, .modal textarea')).filter(x => !x.disabled);
      if (f.length) { const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    }
  });
  let debounce;
  function onBind(e) {
    const t = e.target;
    if (t.dataset && t.dataset.action === 'layer') { GO.Map.layers[t.dataset.layer] = t.checked; GO.Map.sync(); return; }
    const key = t.dataset && t.dataset.bind; if (!key) return;
    if (key === 'setThreshold') {
      if (GO.S.sim.started) { GO.toast('Reset the demo first, then change the threshold.', 'warn'); GO.emit(); return; }
      CFG.sla.escalationThresholdSec = Number(t.value); GO.toast('Escalation threshold set to ' + fmt.dur(CFG.sla.escalationThresholdSec), 'ok'); GO.emit(); return;
    }
    GO.ui[key] = t.value;
    clearTimeout(debounce);
    debounce = setTimeout(() => GO.emit(), t.tagName === 'INPUT' && t.type === 'search' ? 180 : 0);
  }
  document.addEventListener('input', onBind);
  document.addEventListener('change', (e) => { if (e.target.type !== 'search') onBind(e); });

  /* ---------- global search ---------- */
  function searchIndex() {
    const S = GO.S; const items = [];
    S.transformers.forEach(t => items.push({ type: 'transformer', id: t.id, label: t.id, sub: t.capacityKVA + ' kVA · ' + t.location, k: t.id + ' ' + t.location }));
    S.incidents.forEach(i => items.push({ type: 'incident', id: i.id, label: i.id, sub: i.trId + ' · ' + i.type, k: i.id + ' ' + i.trId + ' ' + i.type }));
    S.workOrders.forEach(w => items.push({ type: 'workorder', id: w.id, label: w.id, sub: w.title, k: w.id + ' ' + w.title }));
    D.components.forEach(c => items.push({ type: 'component', id: c.id, label: c.code, sub: c.name, k: c.code + ' ' + c.name }));
    D.parts.forEach(p => items.push({ type: 'part', id: p.partNo, label: p.partNo, sub: p.name, k: p.partNo + ' ' + p.name }));
    S.engineers.forEach(e => items.push({ type: 'engineer', id: e.id, label: e.name, sub: e.id + ' · ' + e.role, k: e.name + ' ' + e.id + ' ' + e.role + ' ' + (e.alias || '') }));
    D.stations.forEach(s => items.push({ type: 'station', id: s.id, label: s.short, sub: s.name, k: s.short + ' ' + s.name + ' ' + s.id }));
    D.substations.forEach(s => items.push({ type: 'location', id: s.id, label: s.id, sub: s.name, k: s.id + ' ' + s.name + ' substation' }));
    items.push({ type: 'location', id: 'pilot', label: 'Thillai Nagar', sub: 'Demo area, Hosur', k: 'thillai nagar hosur pilot' });
    items.push({ type: 'location', id: 'hosur', label: 'Hosur', sub: 'City view', k: 'hosur city krishnagiri' });
    ['DP-03-A', 'DP-03-B', 'DP-03-C'].forEach(p => items.push({ type: 'location', id: 'TR-003', label: p, sub: 'Distribution pillar on TR-003', k: p + ' pillar' }));
    return items;
  }
  function renderSearch() {
    const box = $('#search-results'); const q = ($('#gsearch').value || '').trim().toLowerCase();
    if (!GO.ui.searchOpen || !q) { box.hidden = true; box.innerHTML = ''; $('#gsearch').setAttribute('aria-expanded', 'false'); return; }
    const res = searchIndex().filter(i => i.k.toLowerCase().includes(q)).slice(0, 10);
    GO.ui.searchRes = res; GO.ui.searchIdx = Math.min(GO.ui.searchIdx || 0, Math.max(0, res.length - 1));
    box.hidden = false; $('#gsearch').setAttribute('aria-expanded', 'true');
    box.innerHTML = res.length ? res.map((r, i) => '<li role="option" id="sr-' + i + '" aria-selected="' + (i === GO.ui.searchIdx) + '"><button type="button" tabindex="-1" data-action="search-go" data-type="' + r.type + '" data-id="' + r.id + '"><span class="sr-type">' + r.type + '</span><b>' + U.esc(r.label) + '</b><span class="fine">' + U.esc(r.sub) + '</span></button></li>').join('') : '<li class="sr-none">No matches. Try a transformer ID, incident, engineer or part number.</li>';
    $('#gsearch').setAttribute('aria-activedescendant', res.length ? 'sr-' + GO.ui.searchIdx : '');
  }
  function searchSelect(type, id) {
    GO.ui.searchOpen = false; $('#gsearch').value = ''; renderSearch();
    if (type === 'transformer') { go('dashboard'); handlers['select-tr']({ id }); }
    else if (type === 'incident') openIncident(id);
    else if (type === 'workorder') { const w = sel.wo(id); if (w && w.incidentId) { GO.ui.incidentTab = 'wo'; openIncident(w.incidentId); GO.ui.incidentTab = 'wo'; GO.emit(); } else { GO.ui.incidentFilter = 'All'; go('incidents'); } }
    else if (type === 'component') { GO.ui.component = id; go('grid'); }
    else if (type === 'part') { GO.ui.invPart = id; selectThing('part', id); go('inventory'); }
    else if (type === 'engineer') { selectThing('engineer', id); go('workforce'); }
    else if (type === 'station') { GO.Map.layers.inventory = true; selectThing('station', id); go('dashboard'); const s = sel.station(id); setTimeout(() => GO.Map.flyTo(s.coords, 14), 60); }
    else if (type === 'location') { go('dashboard'); if (id === 'pilot') GO.Map.pilot(); else if (id === 'hosur') GO.Map.reset(); else if (id.startsWith('TR')) handlers['select-tr']({ id }); else { const s = D.substations.find(x => x.id === id); if (s) setTimeout(() => GO.Map.flyTo(s.coords, 15.5), 60); } }
  }
  function bindSearch() {
    const inp = $('#gsearch');
    inp.addEventListener('input', () => { GO.ui.searchOpen = true; GO.ui.searchIdx = 0; renderSearch(); });
    inp.addEventListener('focus', () => { GO.ui.searchOpen = true; renderSearch(); });
    inp.addEventListener('keydown', (e) => {
      const res = GO.ui.searchRes || [];
      if (e.key === 'ArrowDown') { e.preventDefault(); GO.ui.searchIdx = Math.min(res.length - 1, (GO.ui.searchIdx || 0) + 1); renderSearch(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); GO.ui.searchIdx = Math.max(0, (GO.ui.searchIdx || 0) - 1); renderSearch(); }
      else if (e.key === 'Enter' && res[GO.ui.searchIdx || 0]) { e.preventDefault(); const r = res[GO.ui.searchIdx || 0]; searchSelect(r.type, r.id); }
      else if (e.key === 'Escape') { GO.ui.searchOpen = false; renderSearch(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); } });
  }

  /* ---------- boot ---------- */
  function boot() {
    U.initChartDefaults();
    shell();
    GO.baseKpi = sel.kpis();
    bindSearch();
    GO.subscribe(render);
    render('full');
    GO.Map.init('map');
    window.addEventListener('resize', () => GO.Map.resize());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
