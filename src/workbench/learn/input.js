import { controlSpecs } from '../controlsPanel.js';
import { findBoard, MAIN } from '../../process/boards.js';

export const selector = 'button,input,textarea,select,summary,[draggable="true"],[role="treeitem"],[role="switch"],[role="checkbox"],[role="option"],[role="slider"],[role="menuitemcheckbox"],[data-act],.wb-outliner-row,[role="button"],[role="tab"],[role="menuitem"],[contenteditable="true"],[data-guide],[tabindex],a[href],.wb-board-resize,.wb-board-edge';
const sensitive = 'input[type=password],input[type=file],[autocomplete*=password],[data-agent-private]';
const blocked = sensitive+',input[type=hidden],[inert],[aria-hidden=true]';
export const label = el => (el.getAttribute('aria-label') || el.title || el.closest('.wb-row')?.querySelector('.wb-row-label')?.innerText || el.closest('.wb-mx-group')?.querySelector('.wb-mx-cap')?.innerText || el.placeholder ||
  el.querySelector('.wb-menu-text')?.innerText || el.innerText || el.dataset.guide || el.name || '').trim().slice(0, 160);
export function available(el) {
  if (!el?.isConnected || el.closest(blocked) || el.querySelector(sensitive) || !el.getClientRects().length) return false;
  const style = getComputedStyle(el);
  return style.visibility === 'visible' && style.opacity !== '0';
}
export const disabled = el => el.matches(':disabled,[aria-disabled=true]');
export const controls = () => [...document.querySelectorAll(selector)].filter(available);
export function reference(el) {
  if (el.dataset.guide) return { guide: el.dataset.guide };
  if (el.matches('.wb-board-edge,.wb-board-resize')) return { label: el.className, role: 'handle' };
  const scope = el.closest('[data-panel]')?.dataset.panel || el.closest('[data-dock]')?.dataset.dock || '';
  const row=el.closest('[data-guide],[data-ch],[data-id],[data-path],.wb-outliner-row,.wb-sc-row');
  let within='';
  if(row?.dataset.guide) within=row.dataset.guide;
  else if(row?.dataset.ch) within='channel:'+row.dataset.ch;
  else if(row?.dataset.id) within='item:'+row.dataset.id;
  else if(row?.hasAttribute('data-path')) within='folder:'+row.dataset.path;
  else if(row?.classList.contains('wb-outliner-row')) within=row.querySelector('[data-rename-key]')?.dataset.renameKey || '';
  else if(row?.classList.contains('wb-sc-row')) within='shortcut:'+row.querySelector('.wb-sc-label')?.title;
  const action=el.dataset.act;
  return { scope, ...(within?{within}:{}), role: el.getAttribute('role') || el.type || el.localName,
    label:action || (el.classList.contains('wb-sc-key') ? el.textContent : label(el)) };
}
export function resolve(ref, pool = controls()) {
  if (!ref || !ref.guide && !ref.label) return null;
  const matches = pool.filter(el => {
    if (ref.guide) return el.dataset.guide === ref.guide;
    const r = reference(el);
    return r.label === ref.label && (!ref.within || ref.within === r.within) && (!ref.role || ref.role === r.role) && (!ref.scope || ref.scope === r.scope);
  });
  return matches.length === 1 ? matches[0] : null;
}
export const modifiers = a => ({ shiftKey: !!a.shift, ctrlKey: !!a.ctrl, altKey: !!a.alt, metaKey: !!a.meta });
const mouse = (a, el) => {
  const r = el.getBoundingClientRect();
  return { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, ...modifiers(a) };
};

/** One pointer stream for a canvas, draggable control or sandboxed board. No privileged browser input. */
export async function gesture(app, a, { element, guide, signal, gate } = {}) {
  const cv = app.canvas, board = findBoard(app.store.doc, a.board || app.activeBoard || MAIN);
  const frame = a.action === 'sketch' || a.kind === 'sketch' ? app.frames?.frames.get(board?.id) : null;
  if (!element && !board) throw Error('Unknown board');
  if ((a.action === 'sketch' || a.kind === 'sketch') && !frame?.iframe?.contentWindow) throw Error('Open and run the sketch first.');
  const el = element || frame?.iframe || cv.canvas, r = el.getBoundingClientRect();
  if (!Array.isArray(a.points) || !a.points.length || a.points.length > 2048) throw Error('Supply 1–2048 points');
  const path = a.points.map(p => {
    if (!Array.isArray(p) || p.length < 2 || p.length > 4 || !p.every(Number.isFinite)) throw Error('Expected [x,y]');
    const [x,y] = element || frame ? [p[0] * r.width, p[1] * r.height] : cv.toScreen(board.x + p[0], board.y + p[1]);
    return { clientX: r.left + x, clientY: r.top + y, pressure: p[3] ?? .5, p };
  });
  const button = [1,2].includes(a.button) ? a.button : 0, buttons = [1,4,2][button];
  const send = (type, point, down) => {
    const { p, ...pos } = point;
    const ev = { ...pos, ...modifiers(a), buttons: down ? buttons : 0, button: type === 'pointermove' ? -1 : button,
      bubbles: true, cancelable: true, pointerType: a.pointerType === 'pen' ? 'pen' : 'mouse', pointerId: 777, isPrimary: true, pressure: down ? point.pressure : 0 };
    if (frame) {
      for (const t of [type, type.replace('pointer','mouse')]) frame.iframe.contentWindow?.postMessage({ amsFrame: frame.token, type: 'input',
        ev: { t, x: p[0], y: p[1], button, buttons: ev.buttons, shift: !!a.shift, ctrl: !!a.ctrl, alt: !!a.alt, meta: !!a.meta } }, '*');
    } else {
      el.dispatchEvent(new PointerEvent(type, ev));
      if (element) el.dispatchEvent(new MouseEvent(type.replace('pointer','mouse'), ev));
    }
    if (guide?.active) guide.place(point.clientX, point.clientY);
  };
  let point = path[0];
  if (guide?.active) await guide.moveTo({ x: point.clientX, y: point.clientY }, { click: false });
  signal?.throwIfAborted();
  send('pointermove', point, false);
  send('pointerdown', point, true);
  guide?.pulse();
  try {
    const ms = guide?.active && !document.hidden ? Math.max(0, Math.min(60000, a.ms ?? 650)) * guide.pace : 0;
    let i = 1, elapsed = 0, then = performance.now();
    while (i < path.length) {
      if (ms) {
        if (gate) { const t = performance.now(); await gate(); then += performance.now() - t; }
        const now = await new Promise(requestAnimationFrame);
        elapsed += Math.max(0, now - then); then = now;
      }
      signal?.throwIfAborted();
      const end = ms ? Math.floor((path.length - 1) * elapsed / ms) : path.length;
      while (i <= end && i < path.length) send('pointermove', point = path[i++], true);
    }
  } finally { send('pointerup', point, false); guide?.pulse(); }
  if (frame && !button && (a.click || path.length===1)) {
    const p=point.p;
    frame.iframe.contentWindow?.postMessage({amsFrame:frame.token,type:'input',ev:{t:'click',x:p[0],y:p[1],button,buttons:0}},'*');
  }
  if (button === 2 && !frame) el.dispatchEvent(new MouseEvent('contextmenu', { ...mouse(a, el), clientX: point.clientX, clientY: point.clientY, button }));
}

export async function operate(app, el, a, opts = {}) {
  if (!available(el) || disabled(el)) throw Error('Stale, unavailable or disabled control. Read ams_controls again.');
  const m = mouse(a, el);
  switch (a.action) {
    case 'click': el.dispatchEvent(new MouseEvent('click', m)); break;
    case 'double': el.dispatchEvent(new MouseEvent('dblclick', { ...m, detail: 2 })); break;
    case 'context': el.dispatchEvent(new MouseEvent('contextmenu', { ...m, button: 2 })); break;
    case 'hover': el.dispatchEvent(new PointerEvent('pointerenter', { ...m, bubbles: false })); el.dispatchEvent(new MouseEvent('mouseenter', { ...m, bubbles: false })); break;
    case 'focus': el.focus(); break;
    case 'drop': {
      const dest=resolve(a.to);
      if(!dest || disabled(dest)) throw Error('Drop target is unavailable or ambiguous.');
      const r=dest.getBoundingClientRect(), dataTransfer=new DataTransfer();
      const target={...m,clientX:r.left+r.width*(a.x??.5),clientY:r.top+r.height*(a.y??.5)};
      const dispatch=(node,type,pos)=>node.dispatchEvent(new DragEvent(type,{...pos,dataTransfer}));
      if(!dispatch(el,'dragstart',m)) throw Error('This item cannot be dragged.');
      try {
        if(opts.guide?.active) await opts.guide.moveTo({x:target.clientX,y:target.clientY},{click:false});
        opts.signal?.throwIfAborted();
        dispatch(dest,'dragenter',target);
        if(dispatch(dest,'dragover',target)) throw Error('This target did not accept the drop.');
        dispatch(dest,'drop',target);
      } finally { dispatch(el,'dragend',target); }
      break;
    }
    case 'drag': await gesture(app, a, { ...opts, element: el }); break;
    case 'scroll': {
      const deltaX = Number(a.dx) || 0, deltaY = Number(a.dy) || 0;
      if (el.dispatchEvent(new WheelEvent('wheel', { ...m, deltaX, deltaY }))) el.scrollBy(deltaX, deltaY);
      break;
    }
    case 'set':
      if (el.readOnly || typeof a.value !== 'string') throw Error('Expected editable field and string value');
      if (el.matches('textarea,select,input:not([type=checkbox],[type=radio],[type=submit],[type=button])')) {
        if (el.options && ![...el.options].some(o => o.value === a.value && !o.disabled)) throw Error('Unknown option');
        el.value = a.value;
      } else if (el.isContentEditable && !el.closest('.cm-editor')) el.textContent = a.value;
      else throw Error('Use click for buttons or the board code tool for code editors');
      for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
      break;
    case 'key':
      if (!a.key) throw Error('Specify key');
      el.focus();
      for (const type of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: a.key, code: a.code, ...modifiers(a), bubbles: true, cancelable: true }));
      break;
    default: throw Error('Unknown action');
  }
}

/** Use the board's published controls, never an arbitrary program or selector inside the sandbox. */
export function sketchControl(app,{action='inspect',board,name,value,save=false}) {
  const b=findBoard(app.store.doc,board || app.activeBoard);
  if (!b || !['three','p5'].includes(b.kind)) throw Error('Choose a p5 or Three.js sketch.');
  const frame=app.frames.frames.get(b.id);
  const controls=controlSpecs(b.code||'').map(c=>({...c,current:app.frames.getCtl(b.id,c.name)}));
  if (action==='inspect') return {id:b.id,title:b.title,kind:b.kind,running:!!frame?.running,controls};
  if (action!=='set' || !frame?.running) throw Error('Open and run the sketch before changing it.');
  const spec=controls.find(c=>c.name===name);
  if(!spec) throw Error('Choose a control from ams_sketch inspect.');
  if(spec.kind==='range' && (!Number.isFinite(value) || value<spec.min || value>spec.max)) throw Error('Choose a number between '+spec.min+' and '+spec.max+'.');
  if(spec.kind==='toggle' && typeof value!=='boolean') throw Error('Choose true or false.');
  if(spec.kind==='select' && !spec.options.includes(value)) throw Error('Choose an available option.');
  const color=v=>typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v) || Number.isInteger(v) && v>=0 && v<=0xffffff;
  if(spec.kind==='color' && !color(value)) throw Error('Use a hex color.');
  if(spec.kind==='palette' && (!Array.isArray(value) || value.length!==spec.value.length || !value.every(color))) throw Error('Supply the same number of colors.');
  if(save) app.frames.setControl(frame,name,value);
  else if(!app.frames.setCtl(b.id,name,value)) throw Error('The sketch stopped.');
  const current=app.frames.getCtl(b.id,name);
  if(JSON.stringify(current)!==JSON.stringify(value)) throw Error('The control did not change. Check its type and any automation lanes.');
  return {id:b.id,name,current,saved:save};
}

export function sketchEvent(frame,a) {
  if(!frame?.running || !frame.iframe?.contentWindow) throw Error('Run the sketch first.');
  const send=(t,x,y)=>frame.iframe.contentWindow.postMessage({amsFrame:frame.token,type:'input',
    ev:{t,x,y,key:a.key,code:a.code,keyCode:a.keyCode,dx:a.dx,dy:a.dy,shift:a.shift,ctrl:a.ctrl,alt:a.alt,meta:a.meta}},'*');
  if(a.input==='key' && a.key) {send('keydown',0,0);send('keyup',0,0);}
  else if(a.input==='wheel' && a.points?.length) send('wheel',...a.points[0]);
  else throw Error('Specify a key or a wheel position.');
}
