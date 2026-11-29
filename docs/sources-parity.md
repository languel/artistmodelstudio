# Sources: matching threeditor's Streams

*Plan, 28 Nov 2026. Built so far: sound files as sources, and the `midi` source (step 1).*

threeditor (`~/dev/threeditor`) has a fuller input system than artmost: device inputs (Web MIDI, Web Serial), a topic bus, routes from topics to anything in the scene, event rules, hardware outputs, and a *Live inputs* panel in exported players. We want the same reach in artmost, for the next demo and for parity between the tools, **without** taking on threeditor's shape. artmost has one idea where threeditor has several, and should keep it that way.

## The rule: everything is a source

In artmost a **source** is a named stream that code reads by name, `source('cam')`. Every source:

1. **is a picture** that changes (a camera's frame, a sound's spectrum), so a board can show it and `value(x, y)` / `color(x, y)` read it;
2. **has signals**: numbers 0..1 read as properties (`level`, `bass`) or by name (`signal('bass')`);
3. **plays like a clip** when it has a timeline (speed, loop, in and out, volume).

threeditor's inputs fit this rule without a second system:

| threeditor | becomes in artmost |
|---|---|
| a topic, `midi.cc.1.7` | a source's signal, `source('midi').signal('cc.1.7')` |
| a stream input (`input.<id>.`) | a named source (`source('cam2')`) |
| a route (topic → property, with a range and a curve) | *Follow a signal* on a parameter (the current *Follow the sound*, made general) |
| an event rule (rising, falling, threshold, cooldown) | a gesture step on a signal |
| Publish Stream Value (`map.*`) | a board publishing signals of its own (its board source) |
| Send MIDI / Serial | an action, and a signal on a parameter lane |

**Signal names follow threeditor's topic names after the kind** (`cc.1.7`, `note.1.60`, `bend.1`, `rms`), and `signal()` also accepts the whole topic (`'midi.cc.1.7'`). That way a lesson or mapping can move between the two tools with its names unchanged.

## Where things stand

| Input | threeditor | artmost today | Proposed | Effort |
|---|---|---|---|---|
| Camera | input asset (choose a device), flip, rotate and crop, `video.frame`, `video.time` | `camera` source; one camera (the preferred device), mirrored | `deviceId` on the source, so two cameras are two sources; flip, rotate and crop in the source's row | S |
| Microphone | input asset, `audio.rms` | `mic` source: spectrum picture, `level`, `bands(n)` | the same signals as a sound file (`bass`, `onset`, `spectrum`…), sharing the analysis in `audioFileSource.js`; `deviceId` | S |
| Image, video, GIF | asset → **Use as input stream** | `asset` source; also addresses, Wikipedia, Mediathèque | **done** | |
| Sound file | an input asset (audio only) | **done today**: `asset` source, spectrum picture, `level`, `bands`, `spectrum`, `onset`, `bass`, `mid`, `treble`, `centroid` | add pitch from a file (`audioAnalysis.js` has it offline) | S |
| Pose, hands, face, blendshapes | `vision.*` topics from MediaPipe Tasks (pose, hand, holistic, face) | worked out from any source's frames when code asks (`body()`, `point()`, `mask()`); expressions in `process/gestures.js` | signals for points (`signal('right.index.x')`) and expressions (`signal('smile')`), so a parameter can follow them | S |
| **MIDI in** | Web MIDI: `midi.cc.<ch>.<n>`, `midi.note.<ch>.<n>`, `midi.bend.<ch>`, `midi.message` | **done**: `midi` source (below), also `midi` in sketches | | |
| **Serial in** | Web Serial with a line protocol: a bare number → `serial.value`; `name: value` pairs → `serial.<name>`; `serial.line` | **none** | `serial` source with the **same line protocol** (it is p5comp's) | M |
| Routes | topic → property, with input and output ranges, clamp, curve (linear, smoothstep, ease in/out, abs, step) | *Follow the sound*: a keyframe lane driven by the take's sound, low and high values, release | **Follow a signal**: any source, any signal; add input range, clamp and curve (copy threeditor's `mapValue`) | M |
| Event rules | change, rising, falling, enter, exit, match; threshold, cooldown → action | gestures: steps on a body, `hold`, `within`, `cooldown` → action | a gesture step on a signal: `{ signal: 'midi.note.1.60', above: 0.5 }` | S |
| Bus values | `map.*`, Publish Stream Value, `event.*` | a sketch reads the modular synth (`window.patch`) and controls; there is no publish | `ams.publish(name, value)` in a board's code makes signals of its `board` source | S |
| **MIDI / serial out** | Send MIDI CC / Note / Serial, behind an *Arm hardware output* switch | MIDI out for scores (`score/outputs/webmidi.js`) | output actions (`midi cc 1 7 <signal>`) and lanes, behind one *Arm outputs* switch in the Sources panel | M |
| Exported players | a *Live inputs* panel built from the topics the scene uses | p5 zip and player page: the camera and videos only | the same panel, built from the sources a scene uses | M–L |
| Testing without devices | — | camera lessons fall back to Mediathèque films | **record a source's signals into the take** (a lane per signal) and play them back as the source | M |
| Avatar from pose | PoseDriver drives VRM bones | — | out of scope: a three.js board's code reads `source('cam').body` | — |

## The new sources

### `midi`

Added from the Sources panel (a MIDI glyph next to the camera and microphone), with a device menu (all inputs, or one). One `midi` source covers every channel.

```js
const m = source('midi');
m.cc(7)            // 0..127, controller 7 on any channel; m.cc(7, 2) on channel 2
m.note(60)         // the velocity held, 0..127 (0 when released)
m.notes            // the notes held: [{ note, velocity, channel }]
m.bend             // -8192..8191 (-1..1 with the range set to 0..1)
m.onNote = n => …  // each note on, as patch.onNote
m.signal('cc.1.7') // threeditor's names; also 'midi.cc.1.7'
```

- **Its picture** is the 128 controllers as a grid of cells and a keyboard strip with the held notes lit, so a board shows what is arriving, like the microphone's spectrum.
- **Values:** MIDI's own by default (0..127, as threeditor); the source's row switches it to 0..1. `raw()` and `unit()` give either one whatever the setting.
- **Learn** (with step 2): a parameter's diamond → *Follow a signal* → *MIDI: move a control…* takes the next control that moves.
- **Code:** start from the Web MIDI input code in `public/demos/hand-strings.html`, and the output in `score/outputs/webmidi.js`. Access is asked for on the click that adds the source.

### `serial`

Added from the Sources panel. Connecting needs a click and the baud rate (default 9600, kept with the source). It reads lines in threeditor's protocol, so the same Arduino sketch serves both tools:

- `512` → `value`
- `x: 10 y=20 z 30` → `x`, `y`, `z`
- `line` is the last line, as text.

Values are numbers as they arrive. A source has no fixed range, so `signal(name)` gives the raw value and *Follow a signal* gets an input range (threeditor's route input). **Its picture** is a bar per named value, scaled by the highest value seen so far.

### Outputs (with MIDI and serial)

Inputs come first. Outputs follow the same rule: an action (`midi cc 1 7 0.5`, `midi note 1 60`, `serial x=10`) and a lane a parameter can drive. Nothing is sent until **Arm outputs** is on in the Sources panel (threeditor's *Arm hardware output*).

## Order

The next demo uses these sources, so the order follows what a demo needs first:

1. **`midi` source** (in): the device is the most common one in a performance.
2. **Follow a signal**: makes every source's signals drive parameters (range, clamp, curve). This step makes 1 useful without code.
3. **Signal steps in gestures**: a pad or a key fires an action (`run` a board, `board next`), which joins up with Ctrl+Enter / Ctrl+.
4. **`serial` source**.
5. **Camera and microphone by device**, with flip, rotate and crop.
6. **Recording signals into the take** and playing them back: for rehearsing, testing, and lessons without the hardware.
7. **Outputs** (MIDI, serial) behind *Arm outputs*.
8. **Live inputs in exported players**.
9. `ams.publish`, signals for pose points and expressions, pitch from sound files.

Items 1–3 are about a week of work and give a playable demo. Each item ships on its own, with docs and an example.

## What we do not copy

- **A separate Streams panel and topic picker.** Sources stay in the Sources panel. A parameter's *Follow a signal* menu lists each source's signals, which does the topic picker's job.
- **Logic Nodes.** In artmost, logic is code or gestures. Node graphs would be a second language.
- **A primary input** (threeditor publishes one input without a prefix). artmost names every source, and code says which one it reads.
- **MediaPipe from a CDN.** artmost loads its own MediaPipe on demand (`perception/mediapipe.js`) and keeps doing so.

## Open questions

- ~~0..1 or 0..127 for MIDI?~~ Both, per source; 0..127 by default (decided 28 Nov).
- Should one `midi` source cover every device, or one source per device? Proposed: one source by default, which can be pinned to a device. A second source can point at another device.
- Serial needs Chrome or Edge, and the Live inputs panel needs HTTPS or localhost. Both tools share these limits.
