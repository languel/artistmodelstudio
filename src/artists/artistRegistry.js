/**
 * Artist Registry
 *
 * Manages swappable AI and procedural drawing generators.
 */

import { MockArtist } from './MockArtist.js';
import { OllamaArtist } from './OllamaArtist.js';
import { WebGPUTransformersArtist } from './WebGPUTransformersArtist.js';
import { OpenRouterArtist } from './OpenRouterArtist.js';
import { OpenAICompatibleArtist } from './OpenAICompatibleArtist.js';
import { TrainedModelArtist } from './TrainedModelArtist.js';
import { ReferenceFitterArtist } from './ReferenceFitterArtist.js';
import { DistilledArtist } from './DistilledArtist.js';
import { PiArtist } from './PiArtist.js';
import { AgentArtist } from './AgentArtist.js';
import { Lfm3WebGPUArtist } from './Lfm3WebGPUArtist.js';
import { PROVIDERS, providerModels } from './providers.js';

export class ArtistRegistry {
  constructor() {
    this.artists = new Map();

    const mock = new MockArtist();
    const ollama = new OllamaArtist();
    const webgpu = new WebGPUTransformersArtist();
    const openrouter = new OpenRouterArtist();
    const openai = new OpenAICompatibleArtist();
    const trained = new TrainedModelArtist();
    const fitter = new ReferenceFitterArtist();
    const distilled = new DistilledArtist();

    this.register(mock);
    this.register(fitter);
    this.register(openrouter);
    this.register(openai);
    for (const p of PROVIDERS) this.register(new OpenAICompatibleArtist({ id: p.id, name: p.name, baseURL: p.baseURL, models: providerModels(p), modelsPath: p.modelsPath, catalog: p.catalog, proxy: true }));
    this.register(ollama);
    this.register(webgpu);
    this.register(new Lfm3WebGPUArtist());
    this.register(trained);
    this.register(distilled);
    this.register(new AgentArtist());
    this.register(new PiArtist());

    // Default to mock for instant reliability, user or settings can switch
    this.activeId = 'mock';
  }

  register(artist) {
    if (!artist || !artist.id) throw new Error('Artist requires an id property.');
    this.artists.set(artist.id, artist);
  }

  get(id) {
    return this.artists.get(id);
  }

  getActive() {
    return this.artists.get(this.activeId) || this.artists.get('mock');
  }

  setActive(id) {
    if (this.artists.has(id)) {
      this.activeId = id;
    }
  }

  list() {
    return Array.from(this.artists.values()).map(a => ({
      id: a.id,
      name: a.name,
      type: a.type
    }));
  }
}

export const defaultArtistRegistry = new ArtistRegistry();
