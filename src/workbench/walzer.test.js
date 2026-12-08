import { describe, expect, it, vi } from 'vitest';
import { usesWalzer, WalzerBoard } from './walzer.js';

function board() {
  const player = { settings: { tempo: 120, signature: { numerator: 6, denominator: 8 } }, rate: 2, position: () => 9250, playing: true };
  const send = vi.fn();
  const w = new WalzerBoard({ player }, { token: 'board', iframe: { contentWindow: { postMessage: send } } });
  w.context = {};
  const audio = { seek: vi.fn(async () => {}), resume: vi.fn(async () => {}), pause: vi.fn() };
  w.active = { player: audio, rate: 2, score: { seconds: .75 } };
  return { w, player, audio, send };
}

describe('Walzer board transport', () => {
  it('keeps CSS on scene time and seeks within the audio loop at the transport rate', () => {
    const { w, audio, send } = board();
    w.clock();
    expect(send.mock.calls[0][0]).toMatchObject({ beat: .25, ms: 9250, cps: 2 / 1.5 });
    expect(audio.seek).toHaveBeenCalledWith(.125);
    w.clock();
    expect(audio.seek).toHaveBeenCalledTimes(1);
  });
  it('stops on panic and waits for transport playback to restart', () => {
    const { w, player, audio } = board();
    w.clock(); w.panic(); w.clock();
    expect(audio.pause).toHaveBeenCalledOnce();
    expect(audio.resume).toHaveBeenCalledOnce();
    player.playing = false; w.clock();
    player.playing = true; w.clock();
    expect(audio.resume).toHaveBeenCalledTimes(2);
  });
  it('opts in through a Walzer script tag', () => {
    expect(usesWalzer('<script type="text/walzer">')).toBe(true);
    expect(usesWalzer('<script>alert("walzer")</script>')).toBe(false);
  });
});
