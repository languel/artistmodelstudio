import clips from './voiceClips.json';
import { clipHash, encodeWav } from '../narration.js';

export const voices = { off: 'Voice off', scribe: 'Scribe', Delia: 'Delia', kokoro: 'Kokoro', system: 'System' };
const asset = (path) => new URL(path, new URL(import.meta.env.BASE_URL || './', document.baseURI)).href;
let loading,
  pending = Promise.resolve();
async function engine(progress) {
  const url = asset('vendor/phonon/phonon.js');
  const { Phonon } = await import(/* @vite-ignore */ url);
  const model = await Phonon.load({ progress });
  model.lost.then(() => {
    loading = null;
  });
  return model;
}
// Phonon handles one utterance at a time. Use the same blend as Zmaiovo's Scribe.
export function renderLine(text, voice = 'scribe', signal, progress) {
  const job = pending.then(async () => {
    signal?.throwIfAborted();
    loading ||= engine(progress).catch((e) => {
      loading = null;
      throw e;
    });
    const model = await loading;
    signal?.throwIfAborted();
    if (voice === 'scribe' && !model.scribe) {
      const hugh = await model.voiceLatents('Hugh');
      const age = await model.voiceLatents('Vyrmathrax the Ancient');
      model.scribe = hugh.map((x, i) => 0.6 * x + 0.4 * age[i]);
    }
    const { audio, sampleRate } = await model.speak(text.replace(/\bAI\b/g, 'A I'), {
      voice,
      latents: voice === 'scribe' ? model.scribe : undefined,
      speed: 0.97,
      seed: 1,
      signal
    });
    return encodeWav(audio, sampleRate);
  });
  pending = job.catch(() => {});
  return job;
}
export const lineKey = (text) => clipHash('phonon31-v1', 'scribe', 0.97, text);

const cache = new Map();
async function bufferFor(app, ctx, text, voice, signal, progress) {
  if (voice === 'kokoro') {
    return (await app.narrator.clip(text, { engine: 'kokoro', folder: 'Narration/Lessons', onProgress: progress }))
      .buffer;
  }
  const key = lineKey(text);
  const id = voice + key;
  if (cache.has(id)) return cache.get(id);
  let bytes;
  if (voice === 'scribe' && clips.includes(key)) {
    const response = await fetch(asset('learn-voice/' + key + '.mp3'), { signal });
    if (!response.ok) throw Error('Missing narration clip');
    bytes = await response.arrayBuffer();
  } else {
    progress(0);
    bytes = await renderLine(text, voice, signal, progress);
  }
  const buffer = await ctx.decodeAudioData(bytes);
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(id, buffer);
  return buffer;
}

// Pausing a lesson must not pause a sketch, Timeline or the rest of the studio.
export class LessonVoice {
  constructor(app) {
    this.app = app;
  }
  play(text, voice, paused, update, done) {
    const controller = new AbortController();
    const { signal } = controller;
    let source, utter, timer;
    const stop = () => {
      clearTimeout(timer);
      controller.abort();
      source?.stop();
      if (utter) {
        window.speechSynthesis?.cancel();
        if (paused) window.speechSynthesis?.resume();
      }
    };
    const finish = () => {
      if (signal.aborted) return;
      clearTimeout(timer);
      done();
    };
    const system = () => {
      clearTimeout(timer);
      // An unset utterance voice lets the browser pick a remote synthesizer.
      const local = window.speechSynthesis?.getVoices().filter((v) => v.localService && /^en(-|$)/i.test(v.lang)) || [];
      const selected = local.find((v) => /Serena|Samantha/.test(v.name)) || local[0];
      if (!selected) {
        this.app.log('No on-device English voice available. Choose Scribe or Delia.');
        queueMicrotask(finish);
        return;
      }
      utter = new SpeechSynthesisUtterance(text);
      utter.voice = selected;
      utter.lang = selected.lang;
      utter.onend = utter.onerror = finish;
      update(utter.voice?.name || 'System');
      speechSynthesis.speak(utter);
      if (paused) speechSynthesis.pause();
      timer = setTimeout(finish, Math.max(15000, text.length * 180));
    };
    const start = async () => {
      if (voice === 'system') return system();
      this.ctx ||= new AudioContext();
      const ctx = this.ctx;
      if (paused && ctx.state === 'running') void ctx.suspend();
      if (!paused && ctx.state !== 'running') void ctx.resume().catch(() => {});
      const buffer = await bufferFor(this.app, ctx, text, voice, signal, (p) => {
        if (!signal.aborted) update(p >= 99 ? 'Preparing…' : 'Loading ' + Math.round(p) + '%');
      });
      if (signal.aborted) return;
      if (!paused && ctx.state !== 'running') throw Error('Audio needs a click');
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = finish;
      update(voices[voice]);
      source.start();
    };
    const failed = (e) => {
      if (signal.aborted) return;
      console.warn('Lesson narration unavailable', e);
      update('System');
      system();
    };
    timer = setTimeout(() => {
      stop();
      done();
    }, 90000);
    start()
      .then(() => {
        if (source) clearTimeout(timer);
      })
      .catch(failed);
    return {
      stop,
      pause: (on) => {
        paused = on;
        if (utter) on ? speechSynthesis.pause() : speechSynthesis.resume();
        else if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume();
      }
    };
  }
}
