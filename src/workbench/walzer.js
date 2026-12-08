import { playbackSpans } from './walzerHighlight.js';
// The board evaluates song code in its sandbox. Only the compiled score crosses into
// the studio, which owns the audio context and follows the same transport as score marks.
const base = () => new URL(import.meta.env.BASE_URL + 'walzer/', document.baseURI).href;
let compiler;
export function compilerText() {
  return compiler ||= fetch(base() + 'compiler.js').then(r => {
    if (!r.ok) throw new Error('Walzer compiler could not load');
    return r.text();
  }).catch(err => { compiler = null; throw err; });
}

export const usesWalzer = code => /<script\b[^>]*\btype\s*=\s*["']?text\/walzer\b/i.test(code);

// Serialized into frameDoc. Keep this function independent of module scope.
export function walzerFrame(token) {
  let previous, revision = 0, compile;
  const send = msg => parent.postMessage({ amsFrame: token, ...msg }, '*');
  addEventListener('message', async event => {
    const d = event.data;
    if (event.source !== parent || d?.amsFrame !== token || d.type !== 'walzer-clock') return;
    const script = document.querySelector('script[type="text/walzer"]');
    if (!script) return;
    document.documentElement.style.setProperty('--ams-beat-duration', d.beat + 's');
    for (const el of document.querySelectorAll('[data-ams-clock]')) {
      for (const anim of el.getAnimations()) { anim.pause(); anim.currentTime = d.ms; }
    }
    if (d.compiler) compile = new Function(d.compiler + ';return AMS_WALZER.compile')();
    const timing = d.cps + '/' + d.rate;
    if (!compile || previous === timing) return;
    previous = timing;
    const mine = ++revision;
    try {
      const song = await compile(script.textContent, d.cps);
      if (mine === revision) send({ type: 'walzer-song', song, cps: d.cps, rate: d.rate, source: script.textContent, signal: script.dataset.intensity });
    } catch (err) { if (mine === revision) send({ type: 'error', message: 'Walzer: ' + err.message, line: err.line }); }
  });
}

export class WalzerBoard {
  constructor(app, frame) {
    this.app = app;
    this.frame = frame;
  }

  clock(compiler) {
    const p = this.app.player;
    if (!p) return;
    const { tempo, signature } = p.settings;
    const beat = 60 / tempo * 4 / signature.denominator;
    this.cps = p.rate / (beat * signature.numerator);
    const ms = p.position();
    this.frame.iframe?.contentWindow?.postMessage({ amsFrame: this.frame.token, type: 'walzer-clock', ms, beat, rate: p.rate, cps: this.cps, compiler }, '*');
    if (!p.playing) this.silenced = false;
    if (this.silenced) return;
    if (p.playing && !this.context && !this.audioFailed) {
      try {
        this.context = new AudioContext({ latencyHint: 'interactive' });
        this.context.resume().catch(err => this.error(err));
        if (this.song) this.start();
      } catch (err) { this.audioFailed = true; this.error(err); }
    }
    if (this.active) {
      const { player, rate, signal, score } = this.active;
      if (signal) {
        const value = this.app.score.features(ms / 1000).features[signal];
        if (Number.isFinite(value)) player.setIntensity(value);
      }
      if (!p.playing && this.running) { player.pause(); this.running = false; }
      if (p.playing && (!this.running || ms < this.lastMs || this.seek !== p.seekVersion)) {
        const time = ms / 1000 / rate;
        player.seek(score.loop === false ? time : time % score.seconds).catch(err => this.error(err));
        if (!this.running) player.resume().catch(err => this.error(err));
        this.running = true;
      }
    }
    if (this.active?.spans) {
      const { player, source, spans } = this.active;
      this.frame.showSounding(source, this.running ? spans(player.position(), player.loops() > 0, player.intensity) : []);
    }
    this.lastMs = ms;
    this.seek = p.seekVersion;
  }

  accept(d) {
    if (typeof d.source !== 'string' || d.rate !== this.app.player.rate || d.cps !== this.cps || d.song?.score?.version !== 2 || !Array.isArray(d.song.score.events)) return;
    const { score, sources, deferred, warnings } = d.song;
    const rate = this.app.player.rate;
    if (this.song?.source === d.source && this.song.cps === d.cps && this.song.rate === rate && this.song.signal === d.signal) return;
    this.song = { compiled: { score, sources, deferred }, locations: d.song.locations, source: d.source, cps: d.cps, rate, signal: d.signal };
    for (const msg of warnings || []) this.app.log('Walzer: ' + msg);
    if (this.context) this.start();
  }

  async start() {
    const song = this.song;
    let player;
    try {
      const context = this.context;
      if (this.app.player.playing) context.resume().catch(err => this.error(err));
      const { Player } = await import(/* @vite-ignore */ base() + 'index.js');
      if (this.song !== song) return;
      player = new Player({ base: base(), context });
      await player.load(song.compiled);
      if (this.song !== song) return;
      this.active?.player.dispose();
      this.active = { player, rate: song.rate, signal: song.signal, score: song.compiled.score, source: song.source,
        spans: this.frame.showSounding && playbackSpans(song.compiled.score, song.locations, song.source.length) };
      if (player.missing.length) this.app.log('Walzer missing sounds: ' + player.missing.join(', '), 'error');
      player = null;
      this.running = false;
      this.clock();
    } catch (err) { if (this.song === song) { this.song = null; this.error(err); } }
    finally { player?.dispose(); }
  }

  error(err) { this.app.log('Walzer: ' + err.message, 'error'); }

  panic() {
    this.frame.showSounding?.(null, []);
    this.active?.player.pause();
    this.running = false;
    this.silenced = this.app.player.playing;
  }

  dispose() {
    this.frame.showSounding?.(null, []);
    this.song = null;
    this.active?.player.dispose();
    this.active = null;
    this.context?.close().catch(() => {});
  }
}
