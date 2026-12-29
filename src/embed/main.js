import './isolate.js';   // first: it must be in place before any module reads localStorage
import '../workbench/styles.css';
import './embed.css';
import { Workbench } from '../workbench/app.js';
import { setDefaultNoteFont } from '../process/notes.js';
import { startBridge } from './bridge.js';
import { mountTransport } from './transport.js';

const q = new URLSearchParams(location.search);
// The hand fonts are webfonts the embed does not load (the system's script font stands in); notes start in sans.
setDefaultNoteFont(q.get('noteFont') || 'sans');
{
  let theme = q.get('theme');
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
}
document.documentElement.classList.add('ams-embed');

// The panels a drawing tool needs: layers (the outliner), properties and boards. `features=a,b` (ids) adds more, if
// the build has them (the chunky build, AMS_EMBED_FULL=1, has them all).
const LEAN = ['boards', 'outliner', 'properties', 'script', 'patch'];
// The chunky build (AMS_EMBED_FULL=1 npm run build:embed:full) carries every panel and registers them all.
const FULL = typeof __AMS_EMBED_FULL__ !== 'undefined' && __AMS_EMBED_FULL__;
const panels = FULL ? null : [...LEAN, ...(q.get('features') || '').split(',').filter(Boolean)];
const app = new Workbench(document.querySelector('#app'), { embed: { persist: q.get('persist') === '1', panels, full: FULL } });
app.mount();
// A drawing tool has no scenes, assets, docs or settings panel to open with these keys; they go to the host instead.
if (!FULL) for (const id of ['file.save', 'file.open', 'scene.new', 'scene.next', 'scene.prev', 'view.present', 'view.reference', 'app.docs', 'app.settings', 'app.shortcuts', 'score.run']) app.shortcuts.overrides[id] = [];
// The host owns the interface: zen (Alt+Z), the palette's show/hide commands and ams_ui cannot bring the studio's
// islands and docks back. Only the host's `ui` / `set-ui` messages (and opening a panel, below) change what shows.
app.hostSetUI = app.setUI.bind(app);
app.uiLocked = true;   // until the host asks for the `standalone` mode, which gives the studio's own interface back
app.setUI = (...a) => (app.uiLocked ? undefined : app.hostSetUI(...a));
// Panels are tucked away until wanted: opening one (a shortcut, the palette, the menu) brings the docks back.
for (const m of ['open', 'toggleDock']) {
  const orig = app.docks[m].bind(app.docks);
  app.docks[m] = (...a) => { if (app.ui?.panels === false) { document.documentElement.classList.add('ams-panels'); app.hostSetUI({ panels: true }); } return orig(...a); };
}
// A drawing surface: the tools and the zoom, nothing else, until the host asks for more.
if (q.get('guide') !== '1') app.guide.enabled = false;   // no agent cursor or captions over the host's drawing, unless asked
app.hostSetUI({ view: false, panels: false, tools: q.get('tools') !== '0', zoom: q.get('zoom') !== '0' });
startBridge(app, { origin: q.get('origin') || location.origin });
mountTransport(app, { shown: q.get('transport') !== '0' });   // Poliplan plays a score: the transport is part of it (a host with its own clock hides it)
if (import.meta.env?.DEV) window.__ams = app;
