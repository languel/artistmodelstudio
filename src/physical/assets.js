import { boardsOf } from '../process/boards.js';
import { renderToCanvas } from '../process/render.js';

export function drawingBoards(doc) {
  return boardsOf(doc).filter(b => (!b.kind || b.kind === 'drawing') &&
    doc.elements.some(m => (m.board || 'main') === b.id));
}

function assetName(w, name) {
  const base = name.replace(/[^\w. -]/g, '_').slice(0, 165);
  const dot = base.lastIndexOf('.');
  let candidate = base;
  for (let n = 2; Object.hasOwn(w.assets || {}, candidate) || Object.hasOwn(w.files || {}, candidate); n++)
    candidate = dot > 0 ? base.slice(0, dot) + '-' + n + base.slice(dot) : base + '-' + n;
  return candidate;
}

export function drawingAsset(host, b) {
  const scale = Math.min(1, 1400 / Math.max(b.width, b.height));
  const canvas = renderToCanvas(host.app.store.doc, { board: b.id, scale });
  const src = canvas.toDataURL('image/png');
  const name = assetName(host.workbench, b.title + '.png');
  (host.workbench.assets ||= {})[name] = { src, width: canvas.width, height: canvas.height, type: 'image/png' };
  return name;
}

export function imageAttachment(workbench, asset) {
  const img = workbench.assets[asset];
  const aspect = Math.max(.05, Math.min(20, img.width / img.height || 1));
  return { kind: 'drawing', asset, pivotX: 0, pivotY: .5, length: 150, aspect };
}

function restart(host) {
  host.commit();
  for (const board of boardsOf(host.app.store.doc)) if (board.arduinoId === host.id) host.app.frames.restart(board.id);
}
function pick(host) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,audio/*,.ttf,.otf,.woff,.woff2,.csv,.txt,.json';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const w = host.workbench;
      if (file.size > 8 * 1024 * 1024) throw Error('Use Studio Sources for files over 8 MB.');
      const src = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const asset = { src, type: file.type };
      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.src = src; await img.decode();
        asset.width = img.naturalWidth; asset.height = img.naturalHeight;
      }
      if (host.disposed || w !== host.workbench) return;
      const name = assetName(w, file.name);
      (w.assets ||= {})[name] = asset;
      restart(host); host.status('Added ' + name);
    } catch (error) { host.status(error.message, true); }
  };
  input.click();
}

export function assetItems(host) {
  const drawings = drawingBoards(host.app.store.doc);
  return [
    { label: 'Add file…', run: () => pick(host) },
    ...(drawings.length ? [{ label: 'Copy drawing as PNG', items: drawings.map(b => ({ label: b.title, run: () => {
      const name = drawingAsset(host, b);
      restart(host); host.status('Added ' + name);
    } })) }] : []),
    ...Object.keys(host.workbench.assets || {}).map(name => ({
      label: name, items: [
        { label: 'Copy filename', run: () => navigator.clipboard.writeText(name).catch(e => host.status(e.message, true)) },
        { label: 'Remove', disabled: host.diagram.parts.some(p => p.attrs?.servoAttachment?.asset === name),
          run: () => { delete host.workbench.assets[name]; restart(host); } }
      ]
    }))
  ];
}
