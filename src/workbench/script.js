/**
 * Scripts: a lesson performed. Where the guide walks a person to a control, a script does what a person would do: the cursor
 * drags the joints of a sketch (the pointer reaches the sketch as real events), opens the pseudocode, selects a line of it, goes to
 * the code and selects the lines that implement it. Keys and the mouse show on screen, and each cue has its subtitle.
 *
 *   { id, title, lesson?, cues: [ cue, … ] }
 *   cue: { say?, hold?, …one action… }
 *     goto: title                       the camera goes to a board (a frame, or any board)
 *     restart: title                    a sketch starts again from its code (so a drag starts from a known pose)
 *     drag: { on, path, space?, ms? }   press on a sketch, move along the path, release. The path is in fractions of the board
 *                                       ([0.5, 0.5] is its middle) or, with `space: { frame }`, in the units of an orthographic
 *                                       camera that sees `frame` units from top to bottom
 *     click: { summary: title }         press the folded callout (a pseudocode, an example) of a document board
 *     select: { pseudo: title, line }   drag across a line of a pseudocode; { code: title, from, to } across the lines of a code
 *                                       board from the first line that has `from` to the next line that has `to`
 *     draw: { on, space?, shapes }      draw over a board, shape by shape (lines and arcs draw themselves on; see scriptDraw.js)
 *     formula: { on, tex, at, align? }  a formula (TeX) on a board, at a place given as fractions of it
 *     clear: { on, layer? }             take the drawing (or one layer: 'draw', 'formula') off a board; it comes before draw in a cue
 *     point: { on, at, space?, dwell? } the cursor glides to a place on a sketch and rings it (`at` is [x, y] as for a drag, or a list of
 *                                       places to visit in turn, `dwell` ms at each): to show where to look while it is told
 *     set: { on, name, value }          change a control of a sketch (its menu or slider), as a person would
 *     key: 'Alt+K'  (run: true)         show the keys, and press them
 *     wait: ms
 *   The script's `fade` (ms, 1500 unless 0) is how long the picture takes to go to black at the end.
 *   `say` is the subtitle while the cue lasts and, when narration is on, the words the voice speaks (`speak` says other words: a
 *   pronunciation, a pause); the cue lasts until the voice has finished. `hold` is the least time it lasts, in ms.
 */
import { boardsOf } from '../process/boards.js';
import { ScriptOverlay } from './scriptOverlay.js';
import { h } from './ui.js';
import { askConfirm } from './dialog.js';
import { Capture, toVtt } from './scriptRecorder.js';
import { playerPageHtml, titlesOf } from './playerPage.js';
import { timelineBar, estimateSpans, TIMELINE_CSS } from './scriptTimeline.js';
import { scriptDraw } from './scriptDraw.js';
import { mathHtml } from '../process/markdown.js';
import { download } from './ui.js';

const ABORT = Symbol('stop');
const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const frameNext = () => new Promise(r => requestAnimationFrame(r));
const readMs = text => 700 + String(text || '').length * 45;   // about 180 words a minute

export class ScriptPlayer {
  constructor(app) {
    this.app = app;
    this.scripts = new Map();
    this.overlay = new ScriptOverlay();
    this.run = null;
    // the overlay's mouse follows the guide's cursor
    const g = app.guide, place = g.place.bind(g);
    g.place = (x, y) => { place(x, y); this.overlay.follow(x, y); };
    document.head.append(h('style', {}, TIMELINE_CSS));
    this.bar = h('div', { class: 'wb-sc-bar', hidden: true });   // (the timeline goes in it while a script runs)
    this.tl = null; this.chain = Promise.resolve();
    document.body.append(this.bar);
    addEventListener('keydown', e => {
      if (!this.run || this.run.lesson || e.target.closest?.('.tl-add')) return;   // (a note being typed is the note's)
      const typing = e.target.closest?.('input, textarea, select, .cm-editor, [contenteditable]');
      if (e.key === 'Escape') { e.preventDefault(); this.stop(); }
      else if (typing) return;
      else if (e.key === ' ') { e.preventDefault(); this.togglePause(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); this.seek(Math.max(0, Math.min(this.run.script.cues.length - 1, this.run.cue + (e.key === 'ArrowRight' ? 1 : -1)))); }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); if (!this.run.paused) this.togglePause(); this.tl?.setPos(this.run.cue, this.elapsed()); this.tl?.addNote(); }
    }, true);
  }

  register(script) { this.scripts.set(script.id, script); return script; }
  list() { return [...this.scripts.values()].map(({ id, title, summary, cues }) => ({ id, title, summary, cues: cues.length })); }

  // ---- finding things ----------------------------------------------------------------------------------------------------
  board(title) {
    const all = boardsOf(this.app.store.doc);
    return all.find(b => b.title === title && b.kind !== 'frame') || all.find(b => b.title === title) || null;
  }
  frameEl(title) { const b = this.board(title); return b ? this.app.frames?.frames.get(b.id) || null : null; }

  // ---- running -----------------------------------------------------------------------------------------------------------
  get pace() { return this.app.guide.pace; }
  get fast() { return Boolean(this.run?.catchup) || !this.app.guide.active || document.hidden; }
  async pause(ms) { await this.gate(); if (this.fast) return; await new Promise(r => setTimeout(r, ms * this.pace)); this.check(); }
  check() { if (!this.run || this.run.aborted) throw ABORT; }
  async gate() { while (this.run?.paused && !this.run.aborted) await new Promise(r => setTimeout(r, 80)); this.check(); }
  togglePause() {
    const r = this.run; if (!r) return;
    if (r.paused) { r.pausedMs += performance.now() - r.pausedAt; r.paused = false; } else { r.paused = true; r.pausedAt = performance.now(); }
    this.tl?.setState(r.paused ? 'paused' : 'playing');
  }
  /** Seconds into the cue that is playing (the time it was paused does not count). */
  elapsed(r = this.run) { return r ? (performance.now() - r.cueStart - r.pausedMs - (r.paused ? performance.now() - r.pausedAt : 0)) / 1000 : 0; }
  /** Wait for something that is not instant even when the script is: a board that is mounting, a sketch that is starting. */
  async until(cond, ms = 3000) { const t0 = performance.now(); while (!cond() && performance.now() - t0 < ms) { await new Promise(r => setTimeout(r, 60)); this.check(); } }

  /** Play a script (by id or the object). Resolves when it ends or is stopped. */
  async play(which, opts = {}) {
    const prev = this.chain;
    this.stop();
    await prev;   // (the run before has let go of the page: nothing of it is left to see this run as its own)
    const p = this.runScript(which, opts);
    this.chain = p.catch(() => {});
    return p;
  }

  /** Play from a cue: the cues before it are done at once, the narration already made is kept. */
  seek(i) {
    const m = this.memo; if (!m || !this.run || this.run.cap) return null;
    return this.play(m.script, { clips: m.clips, from: i });
  }

  async runScript(which, { narrate, record = null, from = 0, clips = null } = {}) {
    const script = typeof which === 'string' ? this.scripts.get(which) : which;
    if (!script) throw new Error(`No script “${which}”`);
    // Recording: the browser asks for the tab first (it needs the click that started this), then the voice is prepared, then it records.
    let cap = null;
    if (record) {
      try { cap = await Capture.open({ stage: record.crop === false ? null : this.app.stageArea }); }
      catch (err) { this.app.log(`Recording: ${err.name === 'NotAllowedError' ? 'the tab was not shared' : err.message}`, 'error'); return null; }
    }
    const g = this.app.guide, run = this.run = { script, aborted: false, paused: false, hl: [], clips: [], player: null, cap, timeline: [], cue: from, cueStart: performance.now(), pausedMs: 0, pausedAt: 0, catchup: false };
    this.bar.hidden = false;
    g.card.hidden = true; g.cursor.style.opacity = '1';
    this.app.emit('script', 'start', script.id);
    try {
      if (script.lesson && !clips) { const { openLesson } = await import('./walkthroughs.js'); await openLesson(this.app, script.lesson); await frameNext(); }
      if (clips) run.clips = clips;
      else if (narrate ?? this.app.narrator?.on) await this.prepare(script, run);
      this.memo = { script, clips: run.clips };
      this.showTimeline(run);
      if (cap) {
        this.bar.classList.add('rec');
        this.overlay.bounds(cap.region);
        this.overlay.subtitle(''); await new Promise(r => setTimeout(r, 400));   // (the preparing text off the screen first)
        cap.start(run.clips.some(Boolean) ? this.app.narrator.stream.stream : null, record.format);
        await this.pause(500);
      }
      if (clips) await this.resetBoards(script);
      if (from > 0) await this.catchUp(script, from);
      for (let i = from; i < script.cues.length; i++) { await this.gate(); await this.cue(script.cues[i], i); }
      this.overlay.subtitle('');
      await this.fadeOut(script.fade ?? 1500);
      if (cap) await this.pause(700);
    } catch (err) {
      if (err !== ABORT) { this.app.log(`Script “${script.title}”: ${err.message}`, 'error'); console.error(err); }
    }
    let movie = null;
    if (cap && !run.aborted) {
      try { movie = await this.keepMovie(run, cap, record); } catch (err) { this.app.log(`Recording: ${err.message}`, 'error'); }
    } else cap?.close();
    this.finish(run);
    return movie;
  }

  /** The script as an Asset (kind “Scripts”): opening it in the Assets panel plays it, in a scene that has the lesson's boards. */
  async saveAsset(which) {
    const script = typeof which === 'string' ? this.scripts.get(which) : which;
    if (!script) throw new Error(`No script “${which}”`);
    const blob = new Blob([JSON.stringify(script)], { type: 'application/json' });
    blob.kindHint = 'json';
    const a = await this.app.assetStore.add(blob, { title: script.title, kind: 'script', folder: 'Scripts', tags: ['script'], program: JSON.parse(JSON.stringify(script)), meta: { cues: script.cues.length } });
    this.app.log(`“${script.title}” is in Assets (Scripts): open it there to play it.`);
    return a;
  }

  /** The script as one HTML file that plays on its own (the slide, the narration inside, the same cursor and subtitles). */
  async exportPage(which, { narrate, download: save = true } = {}) {
    const script = typeof which === 'string' ? this.scripts.get(which) : which;
    if (!script) throw new Error(`No script “${which}”`);
    this.stop();
    const run = this.run = { script, aborted: false, paused: false, hl: [], clips: [], player: null, timeline: [] };
    this.bar.hidden = true;
    let html = '';
    try {
      if (script.lesson) { const { openLesson } = await import('./walkthroughs.js'); await openLesson(this.app, script.lesson); await frameNext(); }
      if (narrate ?? this.app.narrator?.on) await this.prepare(script, run);
      const { loadThreeFile } = await import('./boardFrames.js');
      html = await playerPageHtml(this.app, script, run.clips, { loadThreeFile, p5Text: () => this.app.frames.p5Text() });
    } catch (err) {
      if (err !== ABORT) { this.app.log(`Export “${script.title}”: ${err.message}`, 'error'); console.error(err); }
    }
    this.finish(run);
    if (!html) return null;
    if (save) { download(html, `${script.id}.html`, 'text/html'); this.app.log(`“${script.title}” saved as ${script.id}.html (${(html.length / 1e6).toFixed(1)} MB): open it in any browser and press Play.`); }
    return html;
  }

  /**
   * The script as an MP4 made by the dev server (scripts/render-video.mjs): the page is exported to exports/player, rendered in headless
   * Chrome with its narration mixed in, and the movie comes back to exports/video. No tab to share, and nothing to click.
   */
  async exportVideo(which, { width = 1920, height = 1080 } = {}) {
    const script = typeof which === 'string' ? this.scripts.get(which) : which;
    if (!script) throw new Error(`No script “${which}”`);
    const post = async (url, body) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json();
    try { if (!(await (await fetch('/__render/ping')).json()).ok) throw new Error('no'); } catch { this.app.log('MP4 export needs the studio running from its dev server (npm run dev) with ffmpeg and Chrome installed.', 'error'); return null; }
    const html = await this.exportPage(script, { download: false });
    if (!html) return null;
    const name = script.id.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
    const saved = await post('/__probe/save', { set: 'player', root: 'exports', files: { [`${name}.html`]: html } });
    if (!saved.ok) { this.app.log(`MP4: ${saved.error}`, 'error'); return null; }
    const start = await post('/__render/start', { page: `/exports/player/${name}.html`, width, height });
    if (!start.id) { this.app.log(`MP4: ${start.error}`, 'error'); return null; }
    this.app.log(`Rendering “${script.title}” as an MP4: it plays through in a browser of its own, as long as the script, and is then encoded.`);
    for (let last = ''; ;) {
      await new Promise(r => setTimeout(r, 2000));
      const st = await (await fetch(`/__render/status?id=${start.id}`)).json();
      if (st.stage === 'error') { this.app.log(`MP4: ${st.error}`, 'error'); return null; }
      const line = st.stage === 'record' ? `Rendering: cue ${st.cue} of ${st.of}` : st.stage === 'encode' ? `Encoding the ${st.what || 'movie'}…` : '';
      if (line && line !== last) { this.app.log(line); last = line; }
      if (st.stage === 'done') {
        this.app.log(`“${script.title}” is rendered: ${st.url} (${(st.bytes / 1e6).toFixed(1)} MB, ${st.seconds} s), with its .vtt beside it.`);
        const a = h('a', { href: st.url, download: `${name}.mp4` }); document.body.append(a); a.click(); a.remove();
        return st;
      }
    }
  }

  /** The movie and its subtitles: kept in Assets, and downloaded. */
  async keepMovie(run, cap, opts) {
    const { script } = run, { blob, ext } = await cap.finish();
    const name = script.id, vtt = new Blob([toVtt(run.timeline)], { type: 'text/vtt' });
    blob.kindHint = 'video'; vtt.kindHint = 'text';
    const A = this.app.assetStore;
    const movie = await A.add(blob, { title: `${script.title} (${ext})`, kind: 'import', folder: 'Videos', tags: ['video', 'script', ext], meta: { script: script.id, seconds: Math.round(cap.seconds()) } });
    await A.add(vtt, { title: `${script.title} (subtitles)`, kind: 'import', folder: 'Videos', tags: ['subtitles', 'vtt'], meta: { script: script.id } });
    if (opts.download !== false) { download(blob, `${name}.${ext}`, blob.type); download(vtt, `${name}.vtt`, 'text/vtt'); }
    this.app.log(`Recorded “${script.title}”: ${(blob.size / 1e6).toFixed(1)} MB ${ext.toUpperCase()}, with a ${name}.vtt of subtitles. It is in Assets (Videos).`);
    return { asset: movie.id, blob, ext, vtt };
  }

  /** Make every line's audio before the first cue, so each cue knows how long it is (and nothing waits for the voice while it plays). */
  async prepare(script, run) {
    const N = this.app.narrator, lines = script.cues.map(c => c.speak ?? c.say).map(t => (t ? String(t).trim() : ''));
    if (!lines.some(Boolean)) return;
    if (!N.ready && !N.loaded && !(await askConfirm('Narration uses a voice that runs in your browser: a one-time download of about 90 MB. Narrate? (No plays the script with subtitles only.)'))) return;
    let done = 0;
    const todo = lines.filter(Boolean).length;
    try {
      for (let i = 0; i < lines.length; i++) {
        this.check();
        if (!lines[i]) continue;
        this.overlay.subtitle(`Preparing the narration · ${done + 1} of ${todo}`);
        run.clips[i] = await N.clip(lines[i], { voice: script.voice, folder: `Narration/${script.title}`, onProgress: p => this.overlay.subtitle(`Loading the voice · ${Math.round(p)}%`) });
        done++;
      }
    } catch (err) {
      if (err === ABORT) throw err;
      run.clips = [];
      this.app.log(`Narration: ${err.message}. The script plays with subtitles only.`, 'error');
    }
    this.overlay.subtitle('');
    this.check();
  }

  stop() { if (this.run) { this.run.aborted = true; this.run.player?.stop(); this.finish(this.run); } }

  finish(run) {
    if (this.run !== run) return;
    this.run = null;
    this.clearHighlights(run);
    for (const el of run.hosts || []) el.querySelector(':scope > .sc-over')?.remove();
    this.overlay.clear();
    this.bar.hidden = true; this.bar.classList.remove('rec');
    this.overlay.bounds(null);
    run.cap?.close();
    clearInterval(this.tick); this.tl?.destroy(); this.tl = null;
    if (this.fadeEl) { this.fadeEl.classList.remove('on'); this.fadeEl.style.transitionDuration = '0ms'; const el = this.fadeEl; setTimeout(() => el.remove(), 50); }
    const g = this.app.guide; g.cursor.style.opacity = '0';
    this.app.emit('script', 'end', run.script.id);
  }

  /** Use the same board interaction adapters in a guided lesson or a filmed script. */
  async performCue(c) {
    if (c.goto) await this.goto(c.goto);
    if (c.restart) await this.restart(c.restart);
    if (c.drag) await this.drag(c.drag);
    if (c.click) await this.click(c.click);
    if (c.clear) await this.clearDraw(c.clear);
    if (c.draw) await this.draw(c.draw);
    if (c.formula) await this.formula(c.formula);
    if (c.select) await this.select(c.select);
    if (c.set) this.setControl(c.set);
    if (c.point) await this.point(c.point);
    if (c.key) await this.key(c.key, c.run);
    if (c.wait) await this.pause(c.wait);
  }

  async cue(c, index) {
    const t0 = performance.now(), clip = this.run.clips[index];
    Object.assign(this.run, { cue: index, cueStart: t0, pausedMs: 0 });
    this.tl?.setPos(index, 0);
    this.app.emit('say', c.say || '', 'Script');
    this.overlay.subtitle(c.say || '');
    const start = this.run.cap ? this.run.cap.seconds() : 0;
    const player = clip ? (this.run.player = this.app.narrator.play(clip.buffer)) : null;
    let spoken = !player;
    player?.ended.then(() => { spoken = true; });
    await this.performCue(c);
    // the cue lasts until the voice has finished (or, without one, long enough to read the subtitle) and for its hold
    while (!spoken) { await new Promise(r => setTimeout(r, 40)); this.check(); }
    if (clip) await this.pause(250 / Math.max(this.pace, 0.0001));
    else if (!this.fast) {
      const least = Math.max(c.hold || 0, c.say ? readMs(c.say) : 0) * this.pace, left = least - (performance.now() - t0);
      if (left > 0) await this.pause(left / Math.max(this.pace, 0.0001));
    }
    if (clip && c.hold && !this.fast) { const left = c.hold * this.pace - (performance.now() - t0); if (left > 0) await this.pause(left / Math.max(this.pace, 0.0001)); }
    if (this.run.cap && c.say) this.run.timeline.push({ start, end: this.run.cap.seconds(), text: c.say });
  }


  // ---- the timeline: where the script is, and getting to a cue ------------------------------------------------------------
  notesKey(script) { return `ams-notes:${script.id}`; }
  showTimeline(run) {
    const { script } = run, { spans, total } = estimateSpans(script.cues, script.cues.map((c, i) => run.clips[i]?.duration || 0));
    let notes = []; try { notes = JSON.parse(localStorage.getItem(this.notesKey(script)) || '[]'); } catch { /* none kept */ }
    this.bar.replaceChildren();
    this.tl = timelineBar(this.bar, {
      title: script.title, cues: script.cues, spans, total, notes,
      onSeek: i => this.seek(i), onToggle: () => this.togglePause(), onStop: () => this.stop(),
      onNotes: n => { try { localStorage.setItem(this.notesKey(script), JSON.stringify(n)); } catch { /* the notes can still be copied out */ } }
    });
    this.tl.setState('playing'); this.tl.setPos(run.cue, 0);
    this.tl.seekable(!run.cap);
    this.bar.addEventListener('focusin', e => { if (e.target.tagName === 'INPUT' && this.run && !this.run.paused) this.togglePause(); });
    clearInterval(this.tick);
    this.tick = setInterval(() => { if (this.run === run && !run.catchup && this.tl && document.activeElement?.tagName !== 'INPUT') this.tl.setPos(run.cue, this.elapsed(run)); }, 100);   // (while a note is typed it keeps the moment it was started at)
  }

  /** The state the cues before `from` leave behind, made at once: the board it is on, the sketches set, what is drawn and selected. */
  async catchUp(script, from) {
    const run = this.run; run.catchup = true;
    this.overlay.subtitle('');
    try {
      for (let j = 0; j < from; j++) {
        await this.gate();
        const c = script.cues[j];
        if (c.goto) await this.goto(c.goto);
        if (c.restart) await this.restart(c.restart);
        if (c.drag) await this.drag(c.drag);
        if (c.click) await this.click(c.click);
        if (c.clear) await this.clearDraw(c.clear);
        if (c.draw) await this.draw(c.draw);
        if (c.formula) await this.formula(c.formula);
        if (c.select) await this.select(c.select);
        if (c.set) this.setControl(c.set);
      }
    } finally { run.catchup = false; }
  }

  /** Back to how the script found the boards it works on: sketches started again, nothing drawn or selected, folded notes folded. */
  async resetBoards(script) {
    this.clearHighlights();
    const boards = titlesOf(script).map(t => this.board(t)).filter(Boolean);
    document.querySelectorAll('.sc-over').forEach(o => o.remove());
    for (const b of boards) {
      const f = this.app.frames?.frames.get(b.id); if (!f) continue;
      f.el?.querySelectorAll('details.md-callout[open]').forEach(d => d.removeAttribute('open'));
      if (f.editor) f.editor.view.dispatch({ selection: { anchor: 0 } });
      if (b.kind === 'three' || b.kind === 'p5') this.app.frames.restart(b.id);
    }
    getSelection()?.removeAllRanges();
    this.app.canvas.invalidate();
    await this.until(() => boards.every(b => { const f = this.app.frames?.frames.get(b.id); return !f || !(b.kind === 'three' || b.kind === 'p5') || (f.iframe?.contentWindow && f.running); }), 3000);
  }

  // ---- cues --------------------------------------------------------------------------------------------------------------
  async goto(title) {
    const all = [{ ...this.app.store.doc.artboard, id: 'main', kind: undefined }, ...this.app.store.doc.boards];
    const b = all.find(x => x.title === title && x.kind === 'frame') || all.find(x => x.title === title);
    if (!b) throw new Error(`No board “${title}”`);
    this.app.goToBoard(b.id, { animate: !this.fast });
    await this.pause(1100);
    await this.until(() => this.frameEl(title)?.el?.isConnected, 2000);   // (a board mounts as it comes into view)
  }

  async restart(title) {
    const b = this.board(title); if (!b) throw new Error(`No board “${title}”`);
    this.app.frames?.restart(b.id);
    this.app.canvas.invalidate();
    await this.until(() => { const f = this.app.frames?.frames.get(b.id); return f?.iframe?.contentWindow && f.running; }, 3000);
    await this.pause(700);
  }

  /** Move the cursor to a screen point (a glide). */
  async glide(x, y, ms) {
    const g = this.app.guide;
    if (this.fast) { g.place(x, y); return; }
    const x0 = g.pos.x, y0 = g.pos.y, t0 = performance.now(), d = Math.max(60, ms ?? Math.min(900, 250 + Math.hypot(x - x0, y - y0) * 0.6) * this.pace);
    await new Promise(res => {
      const step = now => {
        if (!this.run || this.run.aborted) { res(); return; }
        const t = Math.min(1, (now - t0) / d), e = ease(t);
        g.place(x0 + (x - x0) * e, y0 + (y - y0) * e);
        if (t < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    this.check();
  }

  /** Press: the halo on the cursor, the mouse glyph down. */
  async down(button = 'left', drag = false) { this.overlay.press(button, drag); await this.app.guide.click(); }
  up() { this.overlay.press(null); }

  /** Drag on a sketch: the pointer reaches it as events, so it does what it does for a hand. */
  async drag(d) {
    const b = this.board(d.on); if (!b) throw new Error(`No board “${d.on}”`);
    await this.until(() => this.app.frames?.frames.get(b.id)?.iframe?.contentWindow, 2000);
    const f = this.app.frames?.frames.get(b.id);
    if (!f?.iframe?.contentWindow) throw new Error(`“${d.on}” is not running`);
    const aspect = b.width / b.height;
    const frac = ([x, y]) => (d.space?.frame ? [0.5 + x / (d.space.frame * aspect), 0.5 - y / d.space.frame] : [x, y]);
    const pts = d.path.map(frac);
    const screen = ([fx, fy]) => { const r = f.iframe.getBoundingClientRect(); return [r.left + fx * r.width, r.top + fy * r.height]; };
    const send = (t, [fx, fy], buttons) => { try { f.iframe.contentWindow.postMessage({ amsFrame: f.token, type: 'input', ev: { t, x: fx, y: fy, button: 0, buttons, shift: false, ctrl: false, alt: false, meta: false } }, '*'); } catch { /* gone */ } };
    await this.glide(...screen(pts[0]));
    send('pointermove', pts[0], 0);
    await this.pause(200);
    await this.down('left', true);
    send('pointerdown', pts[0], 1); send('mousedown', pts[0], 1);
    const total = (d.ms ?? 1600) * (this.fast ? 0 : this.pace), n = pts.length - 1;
    const at = u => { const k = Math.min(n - 1e-9, u * n), i = Math.floor(k), s = k - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * s, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s]; };
    if (n > 0 && total > 0) {
      const t0 = performance.now();
      await new Promise(res => {
        const step = now => {
          if (!this.run || this.run.aborted) { res(); return; }
          const t = Math.min(1, (now - t0) / total), p = at(ease(t));
          this.app.guide.place(...screen(p)); send('pointermove', p, 1);
          if (t < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
    } else for (const p of pts) send('pointermove', p, 1);
    this.check();
    const last = pts[pts.length - 1];
    send('pointermove', last, 1); send('pointerup', last, 0); send('mouseup', last, 0);
    this.up();
    await this.pause(350);
  }

  /** Press a folded callout of a document board (a pseudocode, an example) and let it open or close. */
  async click(c) {
    if (c.summary) {
      const f = this.frameEl(c.summary); const el = f?.el.querySelector('details.md-callout > summary');
      if (!el) throw new Error(`No folded callout in “${c.summary}”`);
      el.scrollIntoView({ block: 'nearest' }); await frameNext();
      const r = el.getBoundingClientRect();
      await this.glide(r.left + Math.min(r.width / 2, 90), r.top + r.height / 2);
      await this.down('left'); el.click(); this.up();
      await this.pause(350);
    }
  }

  /** Show where to look: the cursor goes to a place on a sketch (or to each of several, in turn) and rings it. */
  async point(p) {
    const f = this.frameEl(p.on), b = this.board(p.on), el = f?.iframe || f?.el;
    if (!el || !b) throw new Error(`No board “${p.on}” to point at`);
    const frac = ([x, y]) => (p.space?.frame ? [0.5 + x / (p.space.frame * (b.width / b.height)), 0.5 - y / p.space.frame] : [x, y]);
    const spots = Array.isArray(p.at[0]) ? p.at : [p.at];
    for (const spot of spots) {
      const r = el.getBoundingClientRect(), [fx, fy] = frac(spot);
      await this.glide(r.left + fx * r.width, r.top + fy * r.height);
      if (!this.fast) await this.app.guide.click();
      await this.pause(p.dwell ?? 700);
    }
  }

  /** The picture goes to black (the stage only, as a recording crops it). */
  async fadeOut(ms) {
    if (!ms || this.fast) return;
    const r = (this.app.stageArea || document.body).getBoundingClientRect();
    const el = this.fadeEl ||= h('div', { class: 'wb-sc-fade' });
    document.body.append(el);
    Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, transitionDuration: `${ms}ms` });
    void el.offsetWidth; el.classList.add('on');
    await this.pause(ms + 500);
  }

  /** Change a control of a running sketch, as its slider or menu would (the sketch follows at once). */
  setControl({ on, name, value }) {
    const b = this.board(on); const f = b && this.app.frames?.frames.get(b.id);
    if (!f?.iframe?.contentWindow) return;
    try { f.iframe.contentWindow.postMessage({ amsFrame: f.token, type: 'ctl', key: name, value }, '*'); } catch { /* gone */ }
    (f.vals ||= {})[name] = value;
  }

  /** Draw over a board: the strokes draw themselves on, one after another (scriptDraw.js). */
  async draw(d, layer = 'draw') {
    const f = this.frameEl(d.on); if (!f) throw new Error(`No board “${d.on}”`);
    (this.run.hosts ||= new Set()).add(f.el);
    await scriptDraw(f.el, { ...d, layer: d.layer || layer }, { html: t => mathHtml(t, false), pace: this.pace, fast: this.fast });
    this.check();
  }
  formula(c) { return this.draw({ on: c.on, layer: c.layer || 'formula', shapes: [{ t: 'formula', at: c.at, align: c.align, tex: c.tex, size: c.size }] }, 'formula'); }
  async clearDraw(c) {
    const f = this.frameEl(c.on); if (!f) return;
    await scriptDraw(f.el, { clear: c.layer || true });
  }

  async select(s) {
    if (s.pseudo) await this.selectPseudo(s);
    else if (s.code) await this.selectCode(s);
  }

  clearHighlights(run = this.run) {
    for (const el of run?.hl.splice(0) || []) el.classList.remove('sc-hl');
  }

  /** Drag across a line of pseudocode: the text is selected as the cursor passes, and the line stays marked. */
  async selectPseudo({ pseudo, line }) {
    const f = this.frameEl(pseudo); if (!f) throw new Error(`No board “${pseudo}”`);
    const rows = [...f.el.querySelectorAll('.pseudo li:not(.gap)')], li = rows[line - 1], code = li?.querySelector('.code');
    if (!code) throw new Error(`“${pseudo}” has no pseudocode line ${line} (open the pseudocode first)`);
    code.scrollIntoView({ block: 'nearest' }); await frameNext();
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT), nodes = [];
    for (let n; (n = walker.nextNode());) if (n.nodeValue.length) nodes.push(n);
    const total = nodes.reduce((a, n) => a + n.nodeValue.length, 0);
    const caret = k => { let left = Math.round(k * total); for (const n of nodes) { if (left <= n.nodeValue.length) return [n, left]; left -= n.nodeValue.length; } const l = nodes[nodes.length - 1]; return [l, l.nodeValue.length]; };
    const rect = k => { const [n, o] = caret(k), r = document.createRange(); r.setStart(n, Math.max(0, o - (o > 0 ? 1 : 0))); r.setEnd(n, Math.max(o, 1)); const b = r.getBoundingClientRect(); return [k === 0 ? b.left : b.right, b.top + b.height / 2]; };
    this.clearHighlights();
    const sel = getSelection(), [sx, sy] = rect(0), [ex, ey] = rect(1);
    await this.glide(sx, sy);
    await this.down('left', true);
    const total_ms = this.fast ? 0 : Math.min(2200, 500 + total * 28) * this.pace, t0 = performance.now();
    const set = k => { const [a, ao] = caret(0), [b, bo] = caret(k); sel.setBaseAndExtent(a, ao, b, bo); };
    if (total_ms > 0) await new Promise(res => {
      const step = now => {
        if (!this.run || this.run.aborted) { res(); return; }
        const t = Math.min(1, (now - t0) / total_ms), k = ease(t);
        set(k); const [x, y] = rect(k); this.app.guide.place(x, y || sy);
        if (t < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    set(1); this.app.guide.place(ex, ey);
    this.up(); this.check();
    li.classList.add('sc-hl'); this.run.hl.push(li);
    await this.pause(250);
  }

  /** Drag across the lines of a code board that implement something: the lines are found by their text, so the script survives edits. */
  async selectCode({ code, from, to, lines, extra = 0 }) {
    const f = this.frameEl(code), ed = f?.editor;
    if (!ed) throw new Error(`No code editor on “${code}”`);
    const doc = ed.view.state.doc;
    let a, b;
    if (lines) [a, b] = lines;
    else {
      for (let i = 1; i <= doc.lines && !a; i++) if (doc.line(i).text.includes(from)) a = i;
      if (!a) throw new Error(`No line with “${from}” in “${code}”`);
      for (let i = a; i <= doc.lines && !b; i++) if (doc.line(i).text.includes(to)) b = i;
      if (!b) throw new Error(`No line with “${to}” in “${code}”`);
      b = Math.min(doc.lines, b + extra);
    }
    ed.scrollToLine(Math.max(1, a - 2)); await frameNext(); await frameNext();
    const p0 = doc.line(a).from + (doc.line(a).text.length - doc.line(a).text.trimStart().length), p1 = doc.line(b).to;
    const at = pos => { const c = ed.view.coordsAtPos(pos); return c ? [c.left, (c.top + c.bottom) / 2] : null; };
    const s0 = at(p0), s1 = at(p1);
    if (!s0 || !s1) throw new Error(`The lines of “${code}” are not on screen`);
    this.clearHighlights();
    await this.glide(...s0);
    await this.down('left', true);
    const ms = this.fast ? 0 : Math.min(2600, 500 + (b - a + 1) * 220) * this.pace, t0 = performance.now();
    const set = pos => ed.view.dispatch({ selection: { anchor: p0, head: pos } });
    if (ms > 0) await new Promise(res => {
      const step = now => {
        if (!this.run || this.run.aborted) { res(); return; }
        const t = Math.min(1, (now - t0) / ms), pos = Math.round(p0 + (p1 - p0) * ease(t));
        set(pos); const p = at(pos); if (p) this.app.guide.place(...p);
        if (t < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    set(p1); const e = at(p1); if (e) this.app.guide.place(...e);
    this.up(); this.check();
    await this.pause(300);
  }

  /** Show keys, and press them (the studio takes them as it takes a real key). */
  async key(chord, run = false) {
    if (this.run?.catchup) return;
    this.overlay.key(chord);
    if (run) {
      const parts = String(chord).split('+').map(s => s.trim()), key = parts[parts.length - 1], mods = parts.slice(0, -1).map(s => s.toLowerCase());
      const ev = { key: key.length === 1 ? key.toLowerCase() : key, bubbles: true, cancelable: true, altKey: mods.includes('alt') || mods.includes('opt'), ctrlKey: mods.includes('ctrl'), metaKey: mods.includes('cmd') || mods.includes('meta'), shiftKey: mods.includes('shift') };
      document.body.dispatchEvent(new KeyboardEvent('keydown', ev));
      document.body.dispatchEvent(new KeyboardEvent('keyup', ev));
    }
    await this.pause(500);
  }
}
