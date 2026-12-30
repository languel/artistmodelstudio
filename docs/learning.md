# Artmost learning and assistant checkpoint · 30 December 2026

Open **Learn** in the [hosted studio](https://languel.github.io/artistmodelstudio/?learn) or start a local copy with `npm run dev`. A new browser also offers a short introduction. No account is needed to watch the tours.

- [How to teach here](https://languel.github.io/artistmodelstudio/?learn=teach-tour) records a real stroke, edits the instruction, shows the learner's options, rehearses feedback and opens Report. The dialogue is scripted. No model is called. Restore the starting scene and open Teach to edit the saved draft.
- [A flock from two lines](https://languel.github.io/artistmodelstudio/?learn=flight) fits a spacing and scale rule to two examples. Watch the red prediction, then [try it](https://languel.github.io/artistmodelstudio/?learn=flight&mode=guide) and choose Accept, Lower or Reject. The same rule transfers to a wave.
- [Which end is higher?](https://languel.github.io/artistmodelstudio/?learn=rising-line&mode=guide) is a short paired exercise. The segment check measures endpoints and deviation in board units. A smaller y is higher.

## Lesson voices

The voice menu beside the playback controls remembers your choice. Speech starts off. **Scribe** uses Zmaiovo’s Phonon 31M narrator recipe, 60% Hugh and 40% Vyrmathrax the Ancient. The two introductory tours ship with 25 short MP3 clips. Scribe reads other lines locally with Phonon on WebGPU or the CPU. **Delia** uses the same model. The initial model download is about 44 MB. **Kokoro** uses the studio’s configured Kokoro voice (Heart by default, about 90 MB). **System** uses a local English voice reported by the browser. If neural speech fails, the same local-only rule applies. Without a local voice, captions continue silently. Instant pace skips speech.

See the [voice credits and licensing notes](../public/learn-voice/credits.txt) for the bundled clips and optional models.

The Phonon runtime in `public/vendor/phonon` comes from Zmaiovo’s installation of blixt/phonon at 36e7e5eff820733be38e9df19ccf58ae891bd45c, with its speaker blend support, Apache license and NOTICE. Model weights stay outside the repository. The browser fetches them when needed. To change a tour line, edit `learn/tours.js`, then run the following from the repository root with a local development server and ffmpeg available.

```sh
export AMS_STUDIO_URL=http://127.0.0.1:3187/
node scripts/render-learn-voice.mjs
node scripts/check-learn-voice.mjs
AMS_REPORT=exports/learn/scribe node scripts/render-learn.mjs teach-tour flight
```

The generator reuses clips keyed by text and voice recipe. Bump the recipe version in `lineKey` when changing the blend, speed or pronunciation. The browser check blocks outside requests and exercises all 25 clips. Use a separate output directory to preserve earlier movies. The optional AMS_VOICE environment variable selects a macOS say voice for comparison.

## Teaching

**Learn** combines 8 earlier walkthroughs, 10 live courses, 3 performed scripts and 3 new entries. Choose Show me, Guide me or Try it myself. A lesson works in a separate scene. Replay and Back use the last 16 step checkpoints. Exit or Escape offers Restore or Keep. An interrupted lesson offers recovery after reload. Assets, settings, sources and saved brushes are shared across scenes. Restore is not a rollback of those shared resources.

**Teach** records actions into a take, or starts from History, an open take or JSON. Stop & edit, add hints and checks, preview, then publish to this browser's Assets or export a portable file. Drafts use IndexedDB. Imported scenes may contain runnable board code. Inspect the author and approve only trusted material. A recorded operation takes precedence over its resulting edit. A drawing diff is the fallback. Arbitrary typed text and credential fields are excluded from interaction recording. Review drawings, code and starting scenes before sharing.

**Tutor** assigns teacher and student independently to Human or AI. Participants can take turns in the same studio. Show me returns the student's drawing. Do it for me retains the demonstration and tags the result as assisted. Retry starts a new attempt. Submit work, then leave feedback or ask the selected AI participant for one turn. The model choice is shared across the Assistant and Tutor and can be changed between turns. Review the machine check and the teacher's comments separately. **Report** exports the last run's steps, checks, assistance and decisions.

## Assistant

In **Assistant → Task**, select an engine and model. For Pratt, connect under Model settings or use the development server's PRATT_LLM_API_KEY. The current account's live model list determines availability. Loading an example only fills the brief. Start task sends the brief and relevant studio state to the selected engine. Use synthetic work for trials. Never put credentials in a brief. Tools must be enabled. For trusted external agents, Agent controls is a separate per-tab opt-in under Settings → Guide.

Write a numbered brief, load Balance or A circle with a slider, or pass structured steps via `ams_task`. A checked step needs matching live state. A model's own checks leave the result for review. The journal survives reload in this tab, with pause, stop, resume with guidance and recent tasks. It stores goals and outcomes, so private tabs and shared computers need care. Long tasks have bounded rounds. If a task blocks, inspect the last check and resume with a correction or another model. Agent (MCP) uses the pending request and reply handshake. A real Astra session remains untested.

```js
await ams.learn({action:'list'})
await ams.learn({action:'schema'})
await ams.learn({action:'coverage'})
await ams.callTool('ams_task', {action:'start', steps:[
  {goal:'Create and open a scene called Study.', checks:{title:'Study'}},
  {goal:'Draw a red circle.', checks:{marks:1,hasMarks:[{shape:'circle'}]}}
]})
await ams.callTool('ams_task',{action:'status'})
```

Inspect `ams.listTools()` for schemas. `ams_learn` and the compatibility name `ams_walkthrough` share one session. Read state and pass step, attempt and revision to reject late replies. Use `ams_controls` and fresh `ams_act` references for UI operations. `ams_sketch` inspects and sets published sketch parameters. Native permission prompts and file or device pickers remain manual.

## Evidence and limits

The local, Git-ignored `exports/learn/` directory contains narrated 1080p videos `teach-tour.mp4` and `flight.mp4`, captions, posters, run reports and `one-unbroken-line.json`. These captures predate the last UI refinements. The original movies used Serena Premium. Updated Scribe renders are under `exports/learn/scribe/`.

| Live route | Balance with checks | Typed brief | Running p5 sketch |
|---|---:|---:|---:|
| Browser LFM3 Pi via WebGPU | 5.8 s | 12.8 s | untested |
| Ollama LFM3 Pi 1.7B | 3.0 s | 6.5 s | 3.0 s |
| Ollama Qwen4 35B A3B | 3.7 s | 8.0 s | 6.5 s |
| Ollama Inkling 2 Mini 26B A5B | 7.8 s | 18.8 s | 13.6 s |
| Pratt Kimi K3 | 54.8 s | 88.8 s | 68.3 s |
| Pratt Amazon Ergo | 7.4 s | 17.2 s | 12.3 s |
| Pratt GLM-5.4 | 11.1 s | 21.3 s | 21.8 s |

Each time is a single successful development trial including browser setup, not a reliability estimate. Browser Pi used a locally served copy of the weights. Pratt exposed pratt-kimi as K3. K3.1+ and access for individual student accounts are unconfirmed. The picker also showed pratt-amazon and pratt-glm. Evidence folders are `checked`, `brief2`, `sketch` and `development/small-sketch2`. Earlier experimental runs include failures. The sketch test reads the saved code and samples three pixels inside the live frame.

Paired turns used synthetic work and browser-driven human roles. Five midsize or Pratt models completed the earlier submission and feedback sequence. Some feedback misread the vertical axis. The first Pi trial also reversed it. The stronger segment check and measured line direction were then tested with Ollama Pi in `development/small-tutor2`. Its final grade rejected a short line but the comment omitted the reason. Do not rely on a model grade alone. Re-run the stronger check across all providers before comparing teaching quality.

Browser checks exercised recording, draft import and publish, hints, demonstrations, assessment, restore, reload, canvas gestures, board handles, sketch controls and input, patches and Timeline. All 24 library entries completed in isolated Chrome across the main run and targeted reruns. Four Klee lessons needed reference loading fixes. The panel scan measures addressability only. Complete execution coverage for every manual action remains open. Chrome and Chromium WebMCP were tested with experimental features enabled, and the local stdio relay was exercised. The Pages build passed. Vitest had 1,104 passes, 2 skips and one failure in the unchanged IanniX importer on a local example (`nx is not defined`).

## Reproduce and resume

```sh
export AMS_STUDIO_URL=http://127.0.0.1:3187/
node scripts/check-learn.mjs "$AMS_STUDIO_URL"
node scripts/check-learn-library.mjs
node scripts/check-learn-actions.mjs "$AMS_STUDIO_URL"
AMS_WEBMCP=1 node scripts/check-agents.mjs "$AMS_STUDIO_URL"
node scripts/render-learn.mjs teach-tour flight
# Live model calls. Choose only the routes you intend to use.
AMS_REPORT=exports/learn/rerun node scripts/check-tasks.mjs ollama/lfm3-1.7b-pi:latest
AMS_PLAIN_BRIEF=1 AMS_REPORT=exports/learn/plain node scripts/check-tasks.mjs ollama/lfm3-1.7b-pi:latest
AMS_HUMAN_TRIAL=1 node scripts/check-tutors.mjs ollama/lfm3-1.7b-pi:latest
node scripts/check-task-sketch.mjs ollama/lfm3-1.7b-pi:latest
BASE_PATH=/artistmodelstudio/ npm run build
```

Next check all providers on the stricter tutoring test, rerun the full library together, test production and embed builds in a browser, and expand execution tests for less common controls and interrupted actions. Keep the Threeditor port deferred. The portable boundaries are `learn/program.js`, `learn/geometry.js` and the task contract. A new host must supply document snapshots, input adapters, command discovery, live state and restoration. Artmost-specific integrations are in `learn/actions.js`, `learn/input.js`, `learn/record.js`, `learn/session.js` and `mcp.js`.
