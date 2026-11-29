import { describe, it, expect } from 'vitest';
import { parseMidi, midiState, midiReader } from './midiSource.js';

const feed = (st, ...msgs) => { for (const m of msgs) st.apply(parseMidi(m)); };

describe('midi source', () => {
  it('parses controllers, notes, note-offs and bend', () => {
    expect(parseMidi([0xb1, 7, 100])).toMatchObject({ type: 'cc', channel: 2, number: 7, raw: 100 });
    expect(parseMidi([0x90, 60, 127])).toMatchObject({ type: 'note', channel: 1, number: 60, raw: 127, value: 1 });
    expect(parseMidi([0x90, 60, 0])).toMatchObject({ type: 'off' });
    expect(parseMidi([0x80, 60, 40])).toMatchObject({ type: 'off' });
    expect(parseMidi([0xe0, 0, 0x40])).toMatchObject({ type: 'bend', raw: 0 });
    expect(parseMidi([0xf8])).toBe(null);   // clock: not kept
  });

  it('reads MIDI values by default and 0..1 when asked', () => {
    const st = midiState(), live = {}, m = midiReader(st, live);
    feed(st, [0xb0, 7, 127], [0xb1, 7, 64], [0x90, 60, 100], [0xe0, 0x7f, 0x7f]);
    expect(m.range).toBe(127);
    expect(m.cc(7)).toBe(64);         // the last on any channel
    expect(m.cc(7, 1)).toBe(127);
    expect(m.note(60)).toBe(100);
    expect(m.bend).toBe(8191);
    expect(m.signal('midi.cc.1.7')).toBe(127);
    expect(m.signal('note.60')).toBe(100);
    live.range = 1;
    expect(m.cc(7, 1)).toBe(1);
    expect(m.note(60)).toBeCloseTo(100 / 127);
    expect(m.bend).toBe(1);
    expect(m.raw('cc', 7, 1)).toBe(127);
    expect(m.unit('cc', 7, 2)).toBeCloseTo(64 / 127);
  });

  it('keeps held notes and recent hits', () => {
    const st = midiState(), m = midiReader(st);
    feed(st, [0x90, 60, 90], [0x99, 36, 120]);
    expect(m.notes.map(n => n.note).sort()).toEqual([36, 60]);
    expect(m.level).toBe(120);
    expect(m.recent(1000).length).toBe(2);
    feed(st, [0x80, 60, 0]);
    expect(m.notes.map(n => n.note)).toEqual([36]);
    expect(m.note(60)).toBe(0);
  });
});
