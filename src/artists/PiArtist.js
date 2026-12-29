import { Artist } from './Artist.js';
import { runPi } from './piLoop.js';

const repo = 'languel/LFM3-1.7B-pi-GGUF';
const file = 'LFM3-1.7B-pi-Q4_K_M.gguf';
const status = detail => window.dispatchEvent(new CustomEvent('ams-engine-status', { detail }));

export class PiArtist extends Artist {
  constructor() {
    super('pi', 'Pi · LFM3-1.7B', 'webgpu');
    this.model = repo;
  }
  getModel() { return repo; }
  getAvailableModels() { return [{ id: repo, name: 'LFM3-1.7B-pi · Q4_K_M' }]; }
  get ready() { return !!this.session; }

  async ensureLoaded(progress = status) {
    if (!navigator.gpu) throw Error('Pi needs WebGPU in a secure browser context.');
    if (!this.loading) this.loading = (async () => {
      progress('Preparing Pi…', 0);
      const url = new URL('vendor/Lfm3ForCausalLM.js', document.baseURI).href;
      const { Lfm3ForCausalLM } = await import(/* @vite-ignore */ url);
      const source = import.meta.env.DEV && import.meta.env.VITE_AMS_PI_URL || repo;
      const model = await Lfm3ForCausalLM.from_pretrained(source, {
        file, maxLength: 32768,
        onProgress(p) {
          const n = p.progress ?? (p.total ? p.loaded / p.total : 0);
          const fraction = n > 1 ? n / 100 : n;
          progress('Loading Pi · ' + Math.round(fraction * 100) + '%', fraction);
        }
      });
      this.session = model.create_session();
      this.runtime = model;
      progress('Pi ready', 1);
    })().catch(err => { this.loading = null; throw err; });
    return this.loading;
  }

  async chat(options) {
    if (this.busy) throw Error('Pi is working on another task.');
    this.busy = true;
    try {
      await this.ensureLoaded();
      return await runPi({ ...options, status, generate: async (messages, tools, signal, maxTokens) => {
        const gen = this.session.generate(messages, { ...(tools.length ? { tools } : {}), signal, enable_thinking: false, do_sample: false, max_new_tokens: maxTokens });
        for await (const event of gen) {
          if (event.type === 'prefill' && event.total) status('Reading · ' + Math.round(100 * event.done / event.total) + '%');
        }
        return gen.result;
      } });
    } finally { this.busy = false; }
  }

  async complete({ system, user, signal, maxTokens }) {
    const result = await this.chat({ messages: [{ role: 'system', content: system }, { role: 'user', content: user }], signal, maxRounds: 1, maxTokens });
    return result.text;
  }
}
