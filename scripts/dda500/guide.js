// Included in the generated teaching copy. One local, sandboxed study runs at a time.
const library = document.querySelector('#p5').textContent;
let active;
for (const section of document.querySelectorAll('[data-week]')) {
  const live = section.querySelector('.live');
  const start = section.querySelector('.run');
  const menu = section.querySelector('select');
  const checked = live.querySelector('output');
  const prediction = section.querySelector('.answers');
  const feedback = prediction.querySelector('output');
  for (const choice of prediction.querySelectorAll('button')) {
    choice.onclick = () => {
      for (const el of prediction.querySelectorAll('button')) {
        el.setAttribute('aria-pressed',String(el === choice));
      }
      feedback.textContent = choice.dataset.right==='true' ? 'Yes. Compare the two studies.' : 'Look again and try the other prediction.';
    };
  }
  const starter = section.querySelector('[download$=".js"]');
  const code = decodeURIComponent(starter.href.split(',')[1]);
  const title = section.querySelector('h2').textContent;
  const reset = () => {
    live.querySelector('iframe')?.remove();
    live.hidden = true;
    start.textContent = 'Run here';
    start.setAttribute('aria-expanded','false');
    active = null;
  };
  const play = () => {
    live.querySelector('iframe')?.remove();
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.setAttribute('sandbox','allow-scripts');
    const setting = menu.name;
    const source = code.replace('const '+setting+" = '"+menu.options[0].value+"'",
      'const '+setting+' = '+JSON.stringify(menu.value));
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}canvas{width:100vw!important;height:auto!important;display:block}</style>'+
      '<script src="data:text/javascript;charset=utf-8;base64,'+library+'"><'+'/script>'+
      '<script>'+source+'<'+'/script>';
    live.hidden = false;
    checked.textContent = menu.value===checked.dataset.target ? 'Matched. What changed?' : '';
    live.append(frame);
  };
  menu.onchange = play;
  start.onclick = () => {
    if (!live.hidden) return reset();
    active?.();
    active = reset;
    start.textContent = 'Close experiment';
    start.setAttribute('aria-expanded','true');
    play();
  };
  const log = section.querySelector('textarea');
  section.querySelector('.save').onclick = () => {
    const header = '# DDA500 · Week '+section.dataset.week+' · '+title;
    const blob = new Blob([header+'\n\nStudy setting: '+menu.value+'\n\n'+log.value+'\n'],{type:'text/markdown'});
    const a = document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='DDA500-FA26-'+section.dataset.week+'-process.md';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
}
