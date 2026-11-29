/**
 * A sound file (an audio asset, or an address that answers with one) as a source. Like the microphone (micSource.js) it is a
 * picture that changes: the spectrum now, low pitches at the left, loud at the top, with the wave over it and a line for where it is.
 * Code reads what the take's sound gives (soundSource.js), from the sound as it plays:
 *
 *   const s = source('drums');  s.level;  s.bands(16);  s.onset;  s.bass;  s.spectrum(32);  s.signal('treble')
 *
 * and it plays like a clip: speed (0 pauses), loop, in and out, volume (it is heard: unlike a video it starts at 0.8, not muted).
 * `video` is the <audio> element, so what reads a clip's duration and time reads this one's too.
 */

const W = 512, H = 256, BINS = 64;
const group = (v, n) => Array.from({ length: n }, (_, i) => { const a = Math.floor(i * v.length / n), b = Math.max(a + 1, Math.floor((i + 1) * v.length / n)); let m = 0; for (let k = a; k < b; k++) m = Math.max(m, v[k] || 0); return m; });
const SIGNALS = ['level', 'bass', 'mid', 'treble', 'onset', 'centroid', 'pitch', 'clarity'];

export async function audioFileLive(url) {
  const audio = document.createElement('audio');
  audio.preload = 'auto';
  audio.loop = false;   // looping is ours (a range, and stopping at its end: see tick)
  audio.src = url;
  await new Promise((resolve, reject) => {
    audio.onloadedmetadata = resolve;
    audio.onerror = () => reject(new Error('Could not load the sound (the format, or the file)'));
  });
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC(), src = ctx.createMediaElementSource(audio), an = ctx.createAnalyser(), gain = ctx.createGain();
  // The analyser hears the sound before the volume: a muted file still moves what reads it.
  an.fftSize = 2048; an.smoothingTimeConstant = 0.6;
  src.connect(an); an.connect(gain); gain.connect(ctx.destination);
  const freq = new Uint8Array(an.frequencyBinCount), wave = new Uint8Array(an.fftSize);
  const hzPerBin = ctx.sampleRate / an.fftSize;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  // Loudness in a band of frequencies (Hz), 0..1.
  const range = (lo, hi) => { const a = Math.max(1, Math.floor(lo / hzPerBin)), b = Math.min(freq.length, Math.max(a + 1, Math.ceil(hi / hzPerBin))); let s = 0; for (let i = a; i < b; i++) s += freq[i]; return s / ((b - a) * 255); };
  let prevSpec = null;

  const live = {
    kind: 'audio', canvas, ready: true, version: 0, video: audio, rate: 1, loop: true, inPoint: 0, outPoint: 1,
    spec: new Array(BINS).fill(0), level: 0, bass: 0, mid: 0, treble: 0, onset: 0, centroid: 0, pitch: 0, clarity: 0, pitchHz: 0,
    /** n loudness values 0..1, low pitch to high, on a curve that gives the low end room (as hearing does) */
    bands(n = 8) {
      const out = new Array(n).fill(0), top = Math.floor(freq.length * 0.75);
      for (let i = 0; i < n; i++) {
        const a = Math.floor(Math.pow(i / n, 2) * top), b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 2) * top));
        let m = 0; for (let j = a; j < b; j++) m = Math.max(m, freq[j]); out[i] = m / 255;
      }
      return out;
    },
    spectrum: (n = BINS) => group(live.spec, Math.max(1, Math.min(BINS, Math.round(n)))),
    signal: name => (SIGNALS.includes(name) ? live[name] : /^fft\d+$/.test(name) ? live.spec[Number(name.slice(3))] || 0 : /^band\d+$/.test(name) ? live.bands(8)[Number(name.slice(4))] || 0 : 0),
    tick(dt = 0.033) {
      if (!live.ready) return;
      if (ctx.state === 'suspended' && live.rate > 0) ctx.resume().catch(() => {});
      an.getByteFrequencyData(freq); an.getByteTimeDomainData(wave);
      const playing = !audio.paused;
      let peak = 0; for (let i = 0; i < wave.length; i += 2) peak = Math.max(peak, Math.abs(wave[i] - 128));
      const v = playing ? Math.min(1, (peak / 128) * 1.6) : 0;
      live.level = v > live.level ? v : live.level * 0.85 + v * 0.15;
      live.bass = playing ? range(20, 250) : 0; live.mid = playing ? range(250, 2000) : 0; live.treble = playing ? range(2000, 12000) : 0;
      // The spectrum on a log scale, 40 Hz to 16 kHz, in BINS bands; its brightness (centroid) and a hit (the rise across it).
      const spec = new Array(BINS);
      for (let i = 0; i < BINS; i++) spec[i] = playing ? range(40 * Math.pow(400, i / BINS), 40 * Math.pow(400, (i + 1) / BINS)) : 0;
      let num = 0, den = 0, flux = 0;
      for (let i = 0; i < BINS; i++) { num += i * spec[i]; den += spec[i]; if (prevSpec) flux += Math.max(0, spec[i] - prevSpec[i]); }
      live.centroid = den > 0 ? num / den / (BINS - 1) : 0;
      prevSpec = spec; live.spec = spec;
      const hit = Math.min(1, (flux / BINS) * 12);
      live.onset = hit > 0.35 && hit > live.onset ? 1 : live.onset * Math.pow(0.5, (dt * 1000) / 120);
      // The picture
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      const bars = live.bands(W / 4);
      for (let i = 0; i < bars.length; i++) {
        const h = Math.max(1, bars[i] * (H - 4)), hue = 200 - bars[i] * 160;
        g.fillStyle = `hsl(${hue} 80% ${25 + bars[i] * 40}%)`; g.fillRect(i * 4, H - h, 4, h);
      }
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.beginPath();   // the wave on top
      for (let i = 0; i < wave.length; i += 8) { const x = (i / wave.length) * W, y = H * 0.25 + ((wave[i] - 128) / 128) * H * 0.22; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      const d = audio.duration;
      if (d) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(Math.round((audio.currentTime / d) * W), 0, 2, H); }
      live.version++;
      // The end of the range (or of the file): back to the in point, or stop there.
      const out = live.outPoint * d, inn = live.inPoint * d;
      if (d && (audio.currentTime >= out - 0.04 || audio.ended) && (!audio.paused || audio.ended) && live.rate > 0) {
        if (live.loop !== false) { audio.currentTime = inn; if (audio.paused) audio.play().catch(() => {}); }
        else { audio.pause(); audio.currentTime = Math.min(out, d); live.onEnd?.(); }
      }
    },
    setRate(rate) {
      live.rate = Math.max(0, Number(rate) || 0);
      if (live.rate === 0) { audio.pause(); return; }
      audio.playbackRate = Math.min(16, Math.max(0.0625, live.rate));
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (audio.paused) audio.play().catch(() => {});
    },
    setVolume(v) { gain.gain.value = Math.max(0, Math.min(1, Number(v) || 0)); },
    setLoop(on) { live.loop = on !== false; },
    setRange(a = 0, b = 1) { live.inPoint = Math.max(0, Math.min(1, Number(a) || 0)); live.outPoint = Math.max(live.inPoint, Math.min(1, b == null ? 1 : Number(b))); },
    atEnd() { const p = live.position(); return Boolean(p) && p.fraction >= live.outPoint - 0.0005 && !live.loop || audio.ended; },
    hasAudio: () => true,
    position() {
      const d = audio.duration || 0, t = audio.currentTime || 0, fps = 30;
      return { frame: Math.round(t * fps), frames: Math.max(1, Math.round(d * fps)), time: t, duration: d, fraction: d ? t / d : 0 };
    },
    seek(f) { if (audio.duration) audio.currentTime = Math.min(1, Math.max(0, f)) * audio.duration; },
    step(n) { const d = audio.duration || 0; let t = (audio.currentTime || 0) + n / 30; if (d) t = ((t % d) + d) % d; audio.currentTime = t; },
    stop() {
      live.ready = false;
      audio.pause(); audio.removeAttribute('src'); audio.load();
      try { src.disconnect(); ctx.close(); } catch { /* closed */ }
    }
  };
  return live;
}
