# GridOps AI — Intelligent Power Outage & Restoration Management

Proposed demonstration for TNEB / TNPDCL. **Every transformer, feeder, store, engineer,
consumer, complaint, reading and AI output in this prototype is simulated or fictional.**

## Run it

Browsers block local scripts from `file://`, so serve the folder:

```bash
cd gridops-ai
python3 -m http.server 8000      # or: npx serve .
```

Open http://localhost:8000. An internet connection is needed only for base-map tiles
(OpenStreetMap/CARTO, optional Esri imagery and AWS terrain). Without it, the simulated
overlays appear on a blank canvas and everything else still works.

## Demo walkthrough (about 3 minutes at 1×)

1. Dashboard opens on a tilted 3D view of Hosur. Click **Thillai Nagar**.
2. Click any transformer marker to see its telemetry in the right panel.
3. Click **Simulate transformer failure**. Use Pause / Next step / Reset and 1× / 2× / 5×.
4. The demo stops at four supervisor approvals (crew, permit-to-work, specialist,
   re-energization). Click **Approve** in the banner to continue.
5. When it finishes, open the incident report from the banner or the Incidents page.

You can also drive any step by hand (reserve parts, assign crew, advance the work order,
investigate the downstream fault). The demo skips steps you have already done.

## Structure

```
index.html            shell and layout
styles.css            all styling (dark command-centre theme)
app.js                routing, rendering, events, global search, activity feed
js/state.js           single state store, selectors, domain actions and safety rules
js/sim.js             deterministic 10-stage simulation script
js/map.js             MapLibre 3D map and simulated overlays
js/ui.js              helpers, charts, toasts, modal
js/views-core.js      dashboard, context panel, digital twin, AI investigation, agents
js/views-ops.js       incidents, inventory, workforce, maintenance, complaints, SLA, analytics, report
data/*.js             mock datasets (config, transformers, engineers, inventory, maintenance, incidents, complaints)
vendor/               MapLibre GL 4.7.1, Chart.js 4.4.4, Lucide 0.441.0, fonts
```

## Things to know

- The Thillai Nagar centre in `data/config.js` is approximate (near Bagalur Road). Verify
  it with a geocoder and edit `pilotArea.center` if needed.
- Escalation threshold (default 02:15:00) can be changed in Settings before a demo starts.
- AI agents are scripted. No model calls are made and no messages are sent.
