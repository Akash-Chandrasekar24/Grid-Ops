/* GridOps AI — shared UI helpers */
(function () {
  const GO = window.GridOps;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls) => '<i data-lucide="' + name + '"' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"></i>';

  // Status vocabulary: one colour + one icon + one word everywhere
  const STATUS = {
    healthy: ['ok', 'circle-check', 'Healthy'], warning: ['warn', 'triangle-alert', 'Warning'], critical: ['crit', 'octagon-alert', 'Critical'], offline: ['off', 'wifi-off', 'Offline'],
    Critical: ['crit', 'octagon-alert'], High: ['warn', 'triangle-alert'], Medium: ['info', 'info'],
    Resolved: ['ok', 'circle-check'], Investigating: ['info', 'search'], 'Field Response': ['info', 'truck'], 'Awaiting Parts': ['warn', 'package'],
    'Repair In Progress': ['info', 'wrench'], Escalated: ['crit', 'siren'], 'Restoration Verified': ['ok', 'badge-check'],
    'On Track': ['ok', 'timer'], 'At Risk': ['warn', 'timer'], Breached: ['crit', 'timer-off'], Met: ['ok', 'timer'],
    Idle: ['muted', 'circle-dashed'], Running: ['info', 'loader'], Completed: ['ok', 'circle-check'], 'Waiting for Approval': ['warn', 'hand'], Failed: ['crit', 'circle-x'],
    Available: ['ok', 'user-check'], Assigned: ['info', 'user-cog'], 'Off Duty': ['muted', 'moon'], 'On Leave': ['muted', 'calendar-off'],
    Pending: ['warn', 'hand'], Approved: ['ok', 'check'], Rejected: ['crit', 'x'],
    Reserved: ['info', 'lock'], 'Transfer Requested': ['warn', 'arrow-left-right'], Dispatched: ['info', 'truck'], Received: ['ok', 'package-check'], Installed: ['ok', 'wrench'], Cancelled: ['muted', 'x'],
    New: ['warn', 'inbox'], Linked: ['info', 'link'], Open: ['warn', 'inbox'],
    'Low Risk': ['ok', 'shield-check'], 'Moderate Risk': ['warn', 'shield'], 'High Risk': ['crit', 'shield-alert'], 'Inspection Required': ['crit', 'scan-search'], 'Insufficient data': ['muted', 'circle-help'],
    Completed_m: ['ok', 'check'], 'Follow-up pending': ['warn', 'clock'], Overdue: ['crit', 'clock-alert'], Scheduled: ['info', 'calendar']
  };
  function badge(status, label) {
    const s = STATUS[status] || ['muted', 'circle'];
    return '<span class="badge b-' + s[0] + '">' + icon(s[1]) + esc(label || s[2] || status) + '</span>';
  }
  function dot(status) { const s = STATUS[status] || ['muted']; return '<span class="dot d-' + s[0] + '" aria-hidden="true"></span>'; }

  function kv(rows) {
    return '<dl class="kv">' + rows.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>').join('') + '</dl>';
  }
  function stateBox(kind, title, text, action) {
    const ic = { error: 'circle-alert', empty: 'inbox', info: 'info', warn: 'triangle-alert', offline: 'wifi-off' }[kind] || 'info';
    return '<div class="statebox sb-' + kind + '" role="' + (kind === 'error' ? 'alert' : 'status') + '">' + icon(ic) +
      '<div><strong>' + esc(title) + '</strong><p>' + text + '</p>' + (action || '') + '</div></div>';
  }
  function sim(label) { return '<span class="simtag" title="Simulated demonstration data">' + esc(label || 'Simulated') + '</span>'; }
  function btn(label, action, attrs, kind, ic) {
    return '<button type="button" class="btn ' + (kind || '') + '" data-action="' + action + '" ' + (attrs || '') + '>' + (ic ? icon(ic) : '') + '<span>' + esc(label) + '</span></button>';
  }
  function table(cols, rows, opts) {
    opts = opts || {};
    return '<div class="table-wrap"><table class="tbl"><thead><tr>' + cols.map(c => '<th scope="col">' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.join('') : '<tr><td colspan="' + cols.length + '" class="tbl-empty">' + (opts.empty || 'No records match these filters.') + '</td></tr>') + '</tbody></table></div>';
  }
  function select(bind, options, value, label) {
    return '<label class="field"><span>' + esc(label) + '</span><select data-bind="' + bind + '">' +
      options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>';
  }
  function input(bind, value, label, ph, type) {
    return '<label class="field"><span>' + esc(label) + '</span><input id="f-' + bind + '" type="' + (type || 'search') + '" data-bind="' + bind + '" value="' + esc(value) + '" placeholder="' + esc(ph || '') + '"></label>';
  }

  /* ---------- toasts ---------- */
  GO.toast = function (msg, kind) {
    const root = document.getElementById('toasts');
    const d = document.createElement('div');
    d.className = 'toast t-' + (kind || 'ok');
    d.innerHTML = icon(kind === 'err' ? 'circle-x' : kind === 'warn' ? 'triangle-alert' : 'check') + '<span>' + esc(msg) + '</span>';
    root.appendChild(d);
    if (window.lucide) window.lucide.createIcons({ root: d });
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 300); }, kind === 'err' ? 6000 : 3600);
  };
  GO.result = function (r) { if (r) GO.toast(r.msg, r.ok ? 'ok' : 'err'); GO.emit(); return r; };

  /* ---------- charts ---------- */
  const registry = {};
  const C = { text: '#94A3B8', grid: 'rgba(37,56,77,.7)', teal: '#00D4AA', blue: '#38BDF8', red: '#FF5C70', amber: '#F5B544', green: '#25D9A1', grey: '#64748B', violet: '#A78BFA' };
  function initChartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.color = C.text;
    Chart.defaults.font.family = 'Inter, "IBM Plex Sans", system-ui, sans-serif';
    Chart.defaults.font.size = 11;
    Chart.defaults.borderColor = C.grid;
    Chart.defaults.animation = false;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.tooltip.backgroundColor = '#17283B';
    Chart.defaults.plugins.tooltip.borderColor = '#25384D';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
  }
  function chart(id, config) {
    if (!window.Chart) return;
    const el = document.getElementById(id); if (!el) return;
    if (registry[id]) { registry[id].destroy(); delete registry[id]; }
    registry[id] = new Chart(el, config);
  }
  function sweepCharts() {
    Object.keys(registry).forEach(id => { const c = registry[id]; if (!document.body.contains(c.canvas)) { c.destroy(); delete registry[id]; } });
  }
  function chartBox(id, h, label) { return '<div class="chart" style="height:' + (h || 180) + 'px"><canvas id="' + id + '" role="img" aria-label="' + esc(label || 'Chart') + '"></canvas></div>'; }

  /* ---------- modal ---------- */
  GO.modal = { id: null, args: null };
  function openModal(id, args) { GO.modal.id = id; GO.modal.args = args || {}; GO.modal.returnFocus = document.activeElement; GO.emit(); }
  function closeModal() {
    GO.modal.id = null; GO.modal.args = null;
    const rf = GO.modal.returnFocus; GO.emit();
    setTimeout(() => { if (rf && document.body.contains(rf)) rf.focus(); }, 30);
  }

  GO.U = { esc, icon, badge, dot, kv, stateBox, sim, btn, table, select, input, chart, chartBox, sweepCharts, initChartDefaults, C, STATUS, openModal, closeModal };
})();
