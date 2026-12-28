/** Small line icons for the workbench (24×24, stroke = currentColor). */
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const ICONS = {
  partAdd: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M7 12h10M12 7v10"/>'),
  partWire: svg('<rect x="2" y="3" width="4" height="4" rx=".5"/><path d="M6 5h6v14h6"/><rect x="18" y="17" width="4" height="4" rx=".5"/>'),
  partSettings: svg('<path d="M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-6 2v4"/>'),
  pcomp: svg('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z"/>'),
  score: svg('<path d="M3.5 17c3-8 7-10.5 12-8.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="15.5" cy="8.6" r="2.2" fill="currentColor"/><circle cx="19" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="19" cy="17" r="0.8" fill="currentColor"/>'),
  gate: svg('<path d="M4 18 20 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="2.4 2.2" stroke-linecap="round"/><path d="M10 8l4 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  select: svg('<path d="M5 3l14 8-6 1.5L10 19z" fill="currentColor"/>'),
  direct: svg('<path d="M5 3l14 8-6 1.5L10 19z"/><rect x="15.5" y="15.5" width="4" height="4" fill="currentColor" stroke="none"/>'),
  erase: svg('<path d="M14.5 4.5l5 5-8.5 8.5H6l-2.5-2.5z"/><path d="M9 10l5 5"/><path d="M11 19.5h9" opacity=".5"/>'),
  manipulate: svg('<path d="M9 12V3.7a1.6 1.6 0 0 1 3.2 0v6.1a1.6 1.6 0 0 1 3.2 0v1.1a1.6 1.6 0 0 1 3.2 0v1.2a1.5 1.5 0 0 1 3 0V15c0 4-2.4 6.5-6.3 6.5h-1.8c-2.9 0-4.4-1.1-6-3.2l-4.1-5.4c-1.2-1.6.7-3.4 2.3-2.2L9 13.3Z"/>'),
  hand: svg('<path d="M8 13V5.5a1.5 1.5 0 013 0V12m0-1V4.5a1.5 1.5 0 013 0V12m0-1.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1a6 6 0 01-5-2.7L3.6 15a1.6 1.6 0 012.6-1.9L8 15"/>'),
  laser: svg('<path d="M4 19.5l3.6-2.6" opacity=".25"/><path d="M7.6 16.9l3.8-3" opacity=".5"/><path d="M11.4 13.9l3.2-3.9" opacity=".8"/><circle cx="17.5" cy="7" r="3" fill="currentColor" stroke="none"/>'),
  point: svg('<circle cx="12" cy="12" r="4" fill="currentColor"/>'),
  points: svg('<path d="M4 17c4-8 8-10 16-9" opacity=".45"/><circle cx="4" cy="17" r="1.6" fill="currentColor"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="14.5" cy="8.4" r="1.6" fill="currentColor"/><circle cx="20" cy="8" r="1.6" fill="currentColor"/>'),
  sculpt: svg('<path d="M3 17c4-1 6-5 9-5s4 3 9 2"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="2 2.2" opacity=".7"/>'),
  line: svg('<path d="M4 18c3-6 5-9 8-9s3 5 8-4"/>'),
  plane: svg('<path d="M5 7l9-3 5 7-4 8-10-2z" fill="currentColor" fill-opacity=".25"/>'),
  circle: svg('<circle cx="12" cy="12" r="7.5" fill="currentColor" fill-opacity=".25"/>'),
  // The same tools when their path is the other one (smooth ⇄ straight): the toolbar shows the tool's state.
  lineStraight: svg('<path d="M4 18l5-7 4 3 7-9"/>'),
  planeSmooth: svg('<path d="M5 9c2-4 8-6 12-3s3 6 1 9-8 4-12 1-3-4-1-7z" fill="currentColor" fill-opacity=".25"/>'),
  circleStraight: svg('<path d="M12 4.5l6.5 3.75v7.5L12 19.5l-6.5-3.75v-7.5z" fill="currentColor" fill-opacity=".25"/>'),
  rect: svg('<rect x="4.5" y="6" width="15" height="12" rx="0.5" fill="currentColor" fill-opacity=".25"/>'),
  guide: svg('<path d="M3 17L21 7" stroke-dasharray="3 3"/>'),
  gesture: svg('<path d="M4 16c4-9 7 4 10-3s4-6 6-4" stroke-dasharray="1.5 3"/>'),
  note: svg('<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4"/>'),
  stages: svg('<path d="M4 6h6M8 12h8M12 18h8"/><circle cx="4" cy="6" r="0.6" fill="currentColor"/>'),
  properties: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  lineNumbers: svg('<path d="M5 6h2v4M5 10h3M5 14h3l-3 4h3M11 7h8M11 12h8M11 17h8" />'),
  slidersCode: svg('<path d="M3 6h10M3 11h7M3 16h10" opacity=".5"/><path d="M15 12h6"/><circle cx="18" cy="12" r="1.8" fill="currentColor"/>'),
  slidersPreview: svg('<rect x="3" y="4" width="18" height="7" rx="1.5" opacity=".6"/><path d="M4 15h16M4 19h16"/><circle cx="9" cy="15" r="1.6" fill="currentColor"/><circle cx="15" cy="19" r="1.6" fill="currentColor"/>'),
  slidersOff: svg('<path d="M4 12h16" opacity=".5"/><circle cx="12" cy="12" r="1.8"/><path d="M5 5l14 14"/>'),
  script: svg('<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>'),
  process: svg('<rect x="3" y="6" width="5" height="12" rx="1"/><rect x="10" y="6" width="5" height="12" rx="1"/><rect x="17" y="6" width="4" height="12" rx="1"/>'),
  assets: svg('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'),
  log: svg('<path d="M4 6h16M4 12h10M4 18h13"/>'),
  exercise: svg('<path d="M4 5h11l5 5v9H4z"/><path d="M8 13l2 2 5-5"/>'),
  history: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>'),
  scenes: svg('<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3.5 9l1-4.2 15.8-2.3.9 4.2z"/><path d="M8.3 4.1l2 3.8M13.1 3.4l2 3.8"/>'),
  board: svg('<rect x="3.5" y="6" width="11" height="12" rx="1"/><rect x="9.5" y="3" width="11" height="12" rx="1" opacity=".55"/>'),
  page: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14h7M9 17h4"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  undo: svg('<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 010 10h-2"/>'),
  redo: svg('<path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 000 10h2"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  // The title (T) and the performance gauge, each with an "off" state (struck through, like the eye)
  label: svg('<path d="M5 5h14M12 5v14"/>'),
  border: svg('<rect x="4" y="4" width="16" height="16" rx="1"/>'),
  borderOff: svg('<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="1.5 3"/>'),
  labelOff: svg('<path d="M5 5h14M12 5v14"/><path d="M3 3l18 18"/>'),
  repeat: svg('<path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4"/>'),
  repeatOff: svg('<path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4"/><path d="M3 3l18 18"/>'),
  volume: svg('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>'),
  mute: svg('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  // Media controls (a player under a board): shown / hidden
  controls: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 10.5l3 1.5-3 1.5z" fill="currentColor"/><path d="M14 12h4"/>'),
  controlsOff: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 10.5l3 1.5-3 1.5z" fill="currentColor"/><path d="M3 3l18 18"/>'),
  codeMin: svg('<path d="M9 5L5 9l4 4M15 5l4 4-4 4"/><path d="M4 18h16"/>'),
  mask: svg('<rect x="6" y="6" width="12" height="12"/><path d="M3 9h3M3 15h3M18 9h3M18 15h3M9 3v3M15 3v3M9 18v3M15 18v3"/>'),
  maskOff: svg('<rect x="6" y="6" width="12" height="12" stroke-dasharray="2 2"/><path d="M3 9h3M3 15h3M18 9h3M18 15h3M9 3v3M15 3v3M9 18v3M15 18v3" opacity=".5"/>'),
  gauge: svg('<circle cx="12" cy="12" r="9"/><path d="M12 12l4-4"/><path d="M7 15.5h.01M12 6.5v.01M17 15.5h.01"/>'),
  gaugeOff: svg('<circle cx="12" cy="12" r="9"/><path d="M12 12l4-4"/><path d="M3 3l18 18"/>'),
  eyeOff: svg('<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 3.9M6.1 6.2A17 17 0 002 12s4 7 10 7a9.8 9.8 0 005-1.3"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  unlock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  up: svg('<path d="M6 14l6-6 6 6"/>'),
  down: svg('<path d="M6 10l6 6 6-6"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  play: svg('<path d="M7 5l12 7-12 7z"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  // How a board blends with what is under it (after SketchCam's glyphs): only the glyph shows once chosen
  blend_normal: svg('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 000 16z" fill="currentColor"/>'),
  blend_multiply: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  blend_screen: svg('<circle cx="12" cy="12" r="8" stroke-dasharray="2.6 2.6"/>'),
  blend_overlay: svg('<circle cx="10" cy="10" r="6"/><rect x="11" y="11" width="8.5" height="8.5" rx="1.2"/>'),
  blend_darken: svg('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>'),
  blend_lighten: svg('<circle cx="12" cy="12" r="3.6"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/>'),
  blend_difference: svg('<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>'),
  blend_exclusion: svg('<circle cx="9" cy="12" r="5.2"/><circle cx="15" cy="12" r="5.2"/>'),
  blend_add: svg('<path d="M12 5v14M5 12h14"/>'),
  fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  picture: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
  viewPicture: svg('<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 16l5-5 4 4 3-3 4 4"/>'),
  viewProcess: svg('<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 12h16M12 4v16" stroke-dasharray="2 2"/><path d="M7 17c3-6 6-6 10-10"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
  snap: svg('<path d="M4 9h16M4 15h16M9 4v16M15 4v16" opacity=".55"/><circle cx="15" cy="9" r="2.6" fill="currentColor" stroke="none"/>'),
  patch: svg('<rect x="3" y="4.5" width="7" height="5.5" rx="1.2"/><rect x="14" y="14" width="7" height="5.5" rx="1.2"/><path d="M10 7.2c5 0 0 9.5 4 9.5"/>'),
  mixer: svg('<path d="M6 4v16M12 4v16M18 4v16" opacity=".5"/><rect x="4" y="13" width="4" height="3" rx=".8" fill="currentColor"/><rect x="10" y="7" width="4" height="3" rx=".8" fill="currentColor"/><rect x="16" y="11" width="4" height="3" rx=".8" fill="currentColor"/>'),
  film: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M8 5v4M16 5v4M8 15v4M16 15v4"/>'),
  brush: svg('<path d="M14 4l6 6-7.5 7.5-6-6z"/><path d="M6.5 11.5C4 12 3 14 3 16.5 3 18 2.5 19.5 1.5 20.5c3 0 6.5-.5 8-2 1.3-1.3 1.5-3 1-4.5"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.4 9.6a2.6 2.6 0 015.1.6c0 1.8-2.5 2.2-2.5 4"/><circle cx="12" cy="17.4" r="0.7" fill="currentColor" stroke="none"/>'),
  keyboard: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M10 10h1M14 10h1M18 10h0M6 14h1M9 14h6M18 14h0"/>'),
  book: svg('<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5z"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
  source: svg('<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8.5 8.5a5 5 0 000 7M15.5 8.5a5 5 0 010 7M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8"/>'),
  camera: svg('<path d="M3 8a2 2 0 012-2h2l1.5-2h7L17 6h2a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><circle cx="12" cy="13" r="3.5"/>'),
  follow: svg('<path d="M4 12a8 8 0 0113.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.7 5.7L4 15.5M4 20v-4.5h4.5"/>'),
  redraw: svg('<rect x="3" y="4" width="8" height="7" fill="currentColor" fill-opacity=".3"/><path d="M14 4l7 7h-7z" fill="currentColor" fill-opacity=".3"/><circle cx="8" cy="17" r="4" fill="currentColor" fill-opacity=".3"/><path d="M14 15h7M14 19h5"/>'),
  snippet: svg('<path d="M9 4C6.500 4 7 7 7 9s-1.500 3-3 3c1.500 0 3 1 3 3s-.500 5 2 5M15 4c2.500 0 2 3 2 5s1.500 3 3 3c-1.500 0-3 1-3 3s.500 5-2 5"/>'),
  format: svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
  minimize: svg('<path d="M4 12h16M8 8l4 4-4 4M16 8l-4 4 4 4" transform="rotate(90 12 12)"/>'),
  save: svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
  // p5comp toolbar glyphs, drawn on the same 24-unit grid.
  upload: svg('<path d="M12 17V2M6 8l6-6 6 6M2 16v6h20v-6"/>'),
  usb: svg('<path d="M12 4v16M12 16l-7-4V8M12 13l7-4V6"/><path fill="currentColor" stroke="none" d="M12 1l4 5H8ZM17 3h4v4h-4ZM5 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/>'),
  comms: svg('<path d="M2 12h20M8 5l-7 7 7 7M16 5l7 7-7 7"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  fork: svg('<circle cx="7" cy="5.5" r="2"/><circle cx="17" cy="5.5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M7 7.5v1.5a3 3 0 003 3h4a3 3 0 003-3V7.5M12 12v5"/>'),
  export: svg('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/>'),
  rotate: svg('<rect x="3" y="8" width="11" height="8" rx="1.5"/><path d="M17 6a5 5 0 013 4M20 10l.5-3M20 10l-3 .5"/>'),
  stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>'),
  group: svg('<rect x="4" y="4" width="9" height="9" rx="1.5"/><rect x="11" y="11" width="9" height="9" rx="1.5"/>'),
  ungroup: svg('<rect x="3.5" y="3.5" width="8" height="8" rx="1.5"/><rect x="12.5" y="12.5" width="8" height="8" rx="1.5"/>'),
  sparkles: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>')
};

export const icon = name => ICONS[name] || '';

const F = 'fill="currentColor" stroke="none"';
/** Each built-in brush and sculpt tool drawn as what it does; custom ones get the generic icon. */
const BRUSH_ICONS = {
  ink: `<path ${F} d="M3.5 19.5c3-6 7-10.5 13-12.5 2-.6 3.6 0 3.8.9.2 1-1 1.4-2.6 1.9-4.8 1.6-9.3 5.4-12.8 10.3z"/>`,
  pen: '<path d="M3.5 18.5c3.5-6.5 8-10.5 16.5-11" stroke-width="2.4"/>',
  speed: '<path d="M3 17c4-7 9-9 18-8" opacity=".5"/><path d="M6 11l1 5M10 9l.5 5M14 8l.2 4.5M18 7.8v4"/>',
  restate: '<path d="M3 17c4-6 9-9 18-9"/><path d="M3 14c4-6 9-8 18-8" opacity=".6"/><path d="M4 19.5c4-6 9-9 17-9.5" opacity=".4"/>',
  zigzag: '<path d="M3 15l3-5 3 7 3-7 3 7 3-7 3 5"/>',
  inner: '<path d="M3 17c4-7 9-9 18-8"/><path d="M6.5 13.6l1.6 1.4M10.5 11.2l1.3 1.6M14.6 9.8l1 1.8M18.6 9.1l.6 1.9" opacity=".7"/>',
  dotted: `<g ${F}><circle cx="4" cy="17" r="1.3"/><circle cx="8" cy="12.8" r="1.3"/><circle cx="12.3" cy="10" r="1.3"/><circle cx="16.6" cy="8.6" r="1.3"/><circle cx="20.6" cy="8.4" r="1.3"/></g>`,
  arcs: '<path d="M3 17a3 3 0 0 1 5-3M8 13a3 3 0 0 1 5-3M13 10a3 3 0 0 1 5-2M18 8a2.5 2.5 0 0 1 3 0"/>',
  flat: `<path ${F} d="M5 7c3-3 10-3 13 0s2 9-2 11-11 2-12-2 -2-6 1-9z"/>`,
  hatch: '<path d="M5 6c3-2 11-2 14 1s1 10-3 11-10 2-11-2S2 8 5 6z" opacity=".45"/><path d="M6 15l7-8M8 18l9-10M12 18.5l6-6.5"/>',
  stipple: `<g ${F}><circle cx="8" cy="8" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16" cy="9" r="1"/><circle cx="7" cy="12" r="1"/><circle cx="11" cy="11.5" r="1"/><circle cx="15" cy="13" r="1"/><circle cx="18" cy="12" r="1"/><circle cx="9" cy="16" r="1"/><circle cx="13" cy="16" r="1"/><circle cx="16.5" cy="17" r="1"/></g>`,
  sleet: '<path d="M5 7l2 3M10 5l2 3M15 6l2 3M7 13l2 3M12 12l2 3M17 13l2 3M9 18l1.5 2.2M14 18l1.5 2.2"/>',
  scumble: '<path d="M4 15c2-4 4 2 6-2s3 3 5-1 3 2 5-2M4 11c2-3 4 1 6-2s3 2 5-1 3 1 5-1" stroke-width="2.2" opacity=".75"/>',
  incised: '<path d="M4 16c4-6 9-8 16-8"/><path d="M4.5 17.6c4-6 9-8 16-8" stroke-width=".8" opacity=".6"/>',
  charcoal: `<path d="M3.5 17c4-7 9-9 17-9" stroke-width="3.6" opacity=".45"/><g ${F}><circle cx="7" cy="13.6" r=".9"/><circle cx="11.5" cy="10.6" r=".9"/><circle cx="15" cy="9.3" r=".9"/><circle cx="18.6" cy="8.4" r=".9"/><circle cx="9" cy="15.4" r=".7"/><circle cx="13.5" cy="12.2" r=".7"/></g>`,
  chalk: '<path d="M3.5 17c4-7 9-9 17-9" stroke-width="3.6" stroke-dasharray="2.2 1.4" stroke-linecap="butt"/>',
  pencil: '<path d="M3.5 19c3-5 7-8.5 12-10" stroke-width="1.1"/><path d="M15 7.5l3 3-2 .5-1.5-1.5z" stroke-width="1.2"/><path d="M18 10.5l2.4-2.4a1.4 1.4 0 0 0-2-2L16 8.5" stroke-width="1.2"/>',
  bristles: '<path d="M4 14c4-4 9-6 17-6M4 16.5c5-4 10-5.4 14-5.5M4.5 19c4-3.4 8-4.6 11-5" stroke-width="1.3"/><path d="M6 12c3-3 7-4.4 12-4.6" stroke-width="1.3" opacity=".5"/>',
  oil: '<path d="M4 16c4-6 9-8 17-8M4.5 18.5c4-5.5 9-7.5 15.5-7.8M6 20c3.5-4 7.5-5.6 11-5.8" stroke-width="2.2" opacity=".8"/>',
  marker: '<path d="M4 17c4-6 9-8 16-8" stroke-width="4.6" stroke-linecap="butt" opacity=".65"/>',
  wash: `<path ${F} d="M5 9c4-4 11-4 14 0s1 8-4 9.5-10 0-10.5-4.5z" opacity=".3"/><path d="M5 9c4-4 11-4 14 0s1 8-4 9.5-10 0-10.5-4.5z" stroke-width="1.5" opacity=".75"/>`,
  dot: `<circle cx="12" cy="12" r="5" ${F}/>`,
  traveler: `<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2.4" ${F}/><circle cx="12" cy="12" r="9.4" stroke-dasharray="1.6 2.4" opacity=".5"/>`,
  path: '<path d="M3 17c4-8 8-10 14-9"/><circle cx="3.6" cy="16.6" r="1.8"/><path d="M16 4.8l5 3.4-5.4 2.6z" fill="currentColor" stroke="none"/>',
  trigger: '<rect x="6.5" y="6.5" width="11" height="11"/><rect x="3" y="3" width="18" height="18" stroke-dasharray="1.6 2.4" opacity=".45"/><rect x="11" y="11" width="2" height="2" fill="currentColor" stroke="none"/>',
  node: '<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" fill-opacity=".22"/><path d="M8.5 12l6-4.5M8.5 12l6 4.5"/>',
  body: `<circle cx="12" cy="12" r="7" ${F}/><circle cx="9.6" cy="9.4" r="1.6" fill="#fff" stroke="none" opacity=".6"/>`
};
const SCULPT_ICONS = {
  push: '<path d="M3 16c4-2 6-6 9-6s5 4 9 6" opacity=".55"/><path d="M12 20v-6M9.5 16.5 12 14l2.5 2.5"/>',
  grab: '<path d="M3 17c4-4 6-9 9-9s5 5 9 9" opacity=".55"/><path d="M12 3v6M9.5 5.5 12 3l2.5 2.5"/><circle cx="12" cy="9" r="1.4" fill="currentColor" stroke="none"/>',
  smooth: '<path d="M3 12l2-3 2 5 2-4 2 4" opacity=".45"/><path d="M12 12c2-3 4-3 5 0s3 3 4 0"/>',
  relax: '<path d="M3 15c5-6 13-6 18 0" opacity=".5"/><g fill="currentColor" stroke="none"><circle cx="4" cy="13.8" r="1.3"/><circle cx="8" cy="10.5" r="1.3"/><circle cx="12" cy="9.5" r="1.3"/><circle cx="16" cy="10.5" r="1.3"/><circle cx="20" cy="13.8" r="1.3"/></g>',
  pinch: '<path d="M4 12h5M20 12h-5M6.5 9.5 9 12l-2.5 2.5M17.5 9.5 15 12l2.5 2.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  twist: '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1 6 6"/>',
  jitter: '<path d="M3 12l2-2 1.5 3.5L9 9l1.5 5L13 9.5l1.5 4L17 10l1.5 3 2.5-2"/>',
  resample: '<path d="M3 16l18-9" opacity=".4"/><g fill="currentColor" stroke="none"><circle cx="3.0" cy="16.0" r="1.3"/><circle cx="6.0" cy="14.5" r="1.3"/><circle cx="9.0" cy="13.0" r="1.3"/><circle cx="12.0" cy="11.5" r="1.3"/><circle cx="15.0" cy="10.0" r="1.3"/><circle cx="18.0" cy="8.5" r="1.3"/><circle cx="21.0" cy="7.0" r="1.3"/></g>',
  simplify: '<path d="M3 16l3-2 2 1 3-4 2 1 3-3 2 1 3-3" opacity=".4"/><path d="M3 16l8-5 10-4"/><g fill="currentColor" stroke="none"><circle cx="3" cy="16" r="1.3"/><circle cx="11" cy="11" r="1.3"/><circle cx="21" cy="7" r="1.3"/></g>',
  thicken: `<path ${F} d="M3 13.5c4-.5 6-3 9-3s5 2.5 9 3v.8c-4 .8-5 3.7-9 3.7s-5-3-9-3.7z"/>`
};
// Custom tools' icons, captured from their preview (a silhouette used as a mask, so it takes the text color).
const ICON_KEY = 'ams_tool_icons_v1';
const loadIcons = () => { try { return JSON.parse(localStorage.getItem(ICON_KEY) || '{}'); } catch { return {}; } };
export function setToolIcon(kind, id, dataUrl) {
  const all = loadIcons(); all[kind] = { ...(all[kind] || {}), [id]: dataUrl };
  try { localStorage.setItem(ICON_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}
const custom = (kind, id) => { const u = loadIcons()[kind]?.[id]; return u ? `<span class="wb-custom-icon" style="-webkit-mask-image:url(${u});mask-image:url(${u})"></span>` : null; };
export const brushIcon = id => (BRUSH_ICONS[id] ? svg(BRUSH_ICONS[id]) : custom('brush', id) || ICONS.brush);
export const sculptIcon = id => (SCULPT_ICONS[id] ? svg(SCULPT_ICONS[id]) : custom('sculpt', id) || ICONS.sculpt);
export const hasBuiltinIcon = (kind, id) => Boolean((kind === 'brush' ? BRUSH_ICONS : SCULPT_ICONS)[id]);

/**
 * An icon from a preview canvas: the square around what was drawn, scaled to 48 px, turned into a
 * silhouette (how far each pixel is from the paper becomes its opacity).
 */
export function iconFromCanvas(src, ground = '#f3efe6') {
  const W = src.width, H = src.height, sctx = src.getContext('2d'), data = sctx.getImageData(0, 0, W, H).data;
  const g = ground.replace('#', ''), gr = parseInt(g.slice(0, 2), 16) || 243, gg = parseInt(g.slice(2, 4), 16) || 239, gb = parseInt(g.slice(4, 6), 16) || 230;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = (y * W + x) * 4, d = data[i + 3] < 60 ? 0 : Math.abs(data[i] - gr) + Math.abs(data[i + 1] - gg) + Math.abs(data[i + 2] - gb);
    if (d > 40) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = W; y1 = H; }
  const side = Math.max(x1 - x0, y1 - y0) + 8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const out = document.createElement('canvas'); out.width = out.height = 48;
  const o = out.getContext('2d');
  o.drawImage(src, cx - side / 2, cy - side / 2, side, side, 0, 0, 48, 48);
  const img = o.getImageData(0, 0, 48, 48);
  for (let i = 0; i < img.data.length; i += 4) {
    const d = img.data[i + 3] < 60 ? 0 : Math.abs(img.data[i] - gr) + Math.abs(img.data[i + 1] - gg) + Math.abs(img.data[i + 2] - gb);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
    img.data[i + 3] = Math.max(0, Math.min(255, (d - 30) * 2));
  }
  o.putImageData(img, 0, 0);
  return out.toDataURL('image/png');
}

/** A node's kind as a small glyph (the shapes of the node brush). */
export function nodeIcon(kind) {
  const P = {
    note: '<rect x="5" y="5" width="14" height="14" rx="3"/>',
    cc: '<circle cx="12" cy="12" r="7"/>',
    gate: '<path d="M5 5h7a7 7 0 0 1 0 14H5z"/>',
    led: '<path d="M12 4l8 8-8 8-8-8z"/>',
    counter: '<path d="M12 4.5l6.5 3.75v7.5L12 19.5l-6.5-3.75v-7.5z"/>',
    switch: '<path d="M8.9 4.5h6.2l4.4 4.4v6.2l-4.4 4.4H8.9l-4.4-4.4V8.9zM6 12h12"/>',
    terminator: '<path d="M6 6l12 12M18 6L6 18" stroke-width="3"/>',
    anchor: '<circle cx="12" cy="12" r="2.6" fill="currentColor"/>'
  };
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${P[kind] || P.note}</svg>`;
}
/** How a node sends on, as a small glyph. */
export function nodeModeIcon(mode) {
  const P = {
    robin: '<path d="M6 12l11-6"/><path d="M6 12l11 6" stroke-dasharray="1.5 2"/>',
    split: '<path d="M6 12l11-6M6 12l11 6"/>',
    random: '<rect x="5" y="10" width="7" height="7"/><rect x="11" y="5" width="7" height="7"/>',
    portal: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'
  };
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${P[mode] || P.robin}</svg>`;
}

export const ROTATE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 1 3 5.7" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/><path d="M5 12a7 7 0 1 1 3 5.7" fill="none" stroke="black" stroke-width="1.6" stroke-linecap="round"/><path d="M2 9l3 4 3-4" fill="black" stroke="white" stroke-width="1"/></svg>')}") 12 12, crosshair`;

// Resize cursors are screen-aligned, even when their handles are rotated.
export function resizeCursor(hx, hy, angle) {
  const step = Math.round((Math.atan2(hy, hx) + angle) * 4 / Math.PI);
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((step % 4) + 4) % 4];
}
