# Artist Model Studio (artmost)

**A creative environment for teaching and learning, for humans and machines alike.**

[Learning and Assistant guide](docs/learning.md) · tours, lesson recording, paired tutoring and checked tasks

### ▶ [Open the studio](https://languel.github.io/artistmodelstudio/) · runs in your browser, nothing to install

![Seurat redrawn in dots, a Schlemmer-style triadic dancer in three.js, the Arecibo message as a playable score, and Muybridge's walker in expressive strokes](docs/images/hero.jpg)

Artist Model Studio, or artmost for short, is an infinite canvas where drawing, code, sound, motion and film live side by side, and where every piece of work keeps a record of **how it was made**. Boards hold drawings, p5.js and three.js sketches, synthesizers, physics and video; lessons are scenes of live boards you can read, run and change; anything can be presented as slides, recorded on a timeline, or published as a page.

What makes it unusual is who it is for. A student, a teacher, a language model and an AI agent all work here the same way: by writing small, readable programs and making visible decisions. So the studio is as much a place to *teach machines* (and to watch how they learn) as it is a place to teach people.

## Physical computing

Click the **chip** in the main toolbar, choose **Add a part** and drag an Uno onto a drawing. Select it and open **Code** to run its sketch. **Connect** routes serial data to Studio drawings, p5, HTML and Three.js. Open **Menu → Examples → Physical computing → Getting started → HelloLED** to run an Arduino sketch beside a linked p5 board. For a mechanical feedback loop, try **Mechanisms → Ball to servo · sensor feedback** and drag the green ball. The [physical computing guide](docs/physical-computing.md) covers components, Studio drawings and physics, USB upload, serial communication and importing p5comp projects.

## Lessons

Build any lesson with one click (Docs → Lessons → *Build the scene*, or type `/lesson` in the command palette). Each is a scene of slides, and every picture, diagram and instrument on them is live code.

<table>
<tr>
<td width="50%"><img src="docs/images/sampling.jpg" alt="Seurat's painting resampled as pure-colour dots"><br><b>Pointillism and Expressionism, by sampling</b><br>How the eye samples light, then Seurat, Munch and Muybridge as sources: sample a picture, decide what to draw there.</td>
<td width="50%"><img src="docs/images/reiniger.jpg" alt="A paper silhouette puppet walking toward the sun"><br><b>The silhouette film</b><br>Rebuild Lotte Reiniger's method for <i>The Adventures of Prince Achmed</i>: lightbox, paper, hinges, a puppet, a layered set and a walk, in three.js.</td>
</tr>
<tr>
<td><img src="docs/images/synthesis.jpg" alt="A sawtooth wave built from six sine waves, with its harmonics"><br><b>Sound synthesis, from a sine wave to a band</b><br>What sound is (pressure, the voice, the ear), then waveforms, envelopes, filters, FM, scales, drums and sequencers; strings, bells, samples and grains in plain Web Audio.</td>
<td><img src="docs/images/visuals.jpg" alt="A modular synth drawn on the canvas: sequencers, synths, a mixer and cables"><br><b>Modular: patches, scores and pictures that listen</b><br>A modular synth drawn on the canvas, sequencers you can see, graphic scores (the Arecibo message among them) that play it, and sketches that move with the music.</td>
</tr>
<tr>
<td><img src="docs/images/threejs.jpg" alt="A pin screen pushed up by a dancing figure"><br><b>Three.js for body and sound</b><br>From a spinning cube to a body you can play, dress, draw and paint with: a pin screen, a laser harp, a body drum, Schlemmer costumes. The full course: <a href="https://github.com/languel/threejslessons">threejslessons</a>.</td>
<td><img src="docs/images/diffusion.jpg" alt="Points flowing along a score field toward the data"><br><b>Diffusion models, from noise to picture</b><br>How image models work, in diagrams and live simulations: the forward and reverse process, the schedule, sampling, guidance.</td>
</tr>
<tr>
<td><img src="docs/images/airstrings.jpg" alt="Glowing strings at many angles, vibrating, with round drum pads and a thrown ball"><br><b>Strings in the Air: an instrument for the body</b><br>Hands, face and claps in front of a camera: stretch strings between two pinches, make drums with a ring of fingers, pluck, hit and throw balls, always in tune; MIDI in and out. Built one idea at a time in p5.js, MediaPipe and Web Audio, and <a href="https://languel.github.io/artistmodelstudio/demos/hand-strings.html">played whole in its own page</a>.</td>
<td></td>
</tr>
</table>

## What you can do here

- **Learn and teach with live material.** Lessons, walkthroughs that guide your cursor to the real controls, and exercises after Kandinsky, Klee and the early algorithmic artists, written for students and models alike.
- **Make with code you can see.** Drawings, brushes, sketches and instruments are short programs you can read, fork and change; numbers in code become sliders.
- **Mix media on one canvas.** Drawings, p5.js and three.js, a modular synthesizer, sound analysis that drives any parameter, 2D physics, images and video.
- **Compose with visual scores.** Draw a path, send a traveler along it, and every mark it crosses can play a note or fire an event: graphic scores in the spirit of IanniX, for sound, animation and code.
- **Present, record and publish.** Show boards as slides, record takes on a timeline with narration, music and cameras, and export a film or a single HTML page that replays the work.
- **Keep the process, not only the result.** Every mark and change keeps its order, its tool and the reason for it, so work can be replayed step by step, studied, and learned from.
- **Work with models and agents.** Language models write the same programs people do; an agent can drive every control through MCP, build scenes and make films; a small local model learns from your decisions.

## More

- **[Documentation](docs/README.md)**: getting started, the lessons, guides
- **[Technical overview](docs/technical.md)**: running it locally, architecture, the classic studio, engines and models, a map of every document
- **[Driving it from agents](docs/mcp.md)** (MCP)

Run it on your own machine:

```bash
npm install
npm run dev
```

MIT licensed. Bundled reference images are public domain; third-party licenses are listed in the [technical overview](docs/technical.md#licenses).

### Live coding with Walzer

In **Code → Board**, select **Walzer**. The board itself is a CodeMirror editor. Edit a labeled pattern or a Walzer song module and press **Cmd/Ctrl+Enter** to evaluate it on the scene transport. Edits stay in the draft until evaluated. **Ctrl+.** stops this board. The Timeline pauses or resumes the whole scene.

Compiled events light their source tokens by track during playback. The highlights follow the sounding version and clear when the draft differs. Code Help provides local TypeScript completions and hover signatures for the Walzer API. One cycle occupies one scene bar. Tempo, signature, playback rate, loops and seeks come from the scene. A numeric score output named `energy` sets layer intensity from 0 to 1. The starter uses locally synthesized voices. Sample patterns may fetch recordings on first use.

Try the seven built-in demos in **Snippets**. Use **Properties → Board → Code Style** to set up the editor for a performance. [Walzer and codeboard controls](docs/workbench.md#walzer-live-coding).

Playback runs in the served studio. A standalone HTML board export or offline film render does not include the Walzer soundtrack.
