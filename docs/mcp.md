# Driving the studio from an agent (MCP / WebMCP)

Artmost exposes the current workbench tool catalog through the browser and a local MCP relay. Call `ams.listTools()` to see the tools available in the open editor.

See [Learning and Assistant](learning.md) for `ams_learn`, `ams_task`, sketch controls, model access and live test results.

## Delegate work in Artmost

In the Assistant model menu, select **Engine → Pi · LFM3**. The first use downloads the tuned `languel/LFM3-1.7B-pi-GGUF` weights (about 1.1 GB). Inference runs on WebGPU. Settings → Model also has Download and Test. The text model reads document and tool results. Review slide content and visual composition before presenting.

One message can include several numbered tasks. Use Shift+Enter between lines. A shared introduction applies to every task. Each gets the configured Steps budget, up to 12 tasks per message. Stop cancels further actions and leaves completed edits in place. Use Undo to revise them.

```text
1. Draw a blue circle at the left and an orange rectangle at the right.
2. Create a slide titled "Contrast". Explain why warm colors stand out against cool colors in one sentence. Draw a red circle in the center.
3. Create a slide titled "Balance". Give the learner an exercise in comparing visual weight. Draw a green square on the left and a purple circle on the right.
```

With **Studio tools** enabled, Pi calls native tools, reads results and can retry errors. It checks board and mark counts between tasks. These counts show what was edited, not whether the result meets the brief. The quick field also supports Pi. To use local weights in development, set `VITE_AMS_PI_URL` to a CORS-enabled folder serving `LFM3-1.7B-pi-Q4_K_M.gguf` before starting Vite.

For an external agent, select **Agent (MCP)** instead. Read `ams_pending` and pass its id and response text to `ams_answer` once. Chat, quick commands and Generate share one active request. Follow the format in the returned system prompt. In tool-enabled Chat, return JSON with say, actions and done. Set done to false to receive results in the next request. Stop and the three-minute timeout invalidate the id. An external client must service the requests.

### Browser controls

Enable **Settings → Guide → Agent controls** for this tab, or open the loopback development URL with `?agent=1`. This option gates generic UI operations and Pi delegation. Existing document and simulation tools remain available. Use a trusted client and a dedicated tab. Fields and actions may expose private text or invoke configured models. Password and file input values are excluded. Browser permissions, OS dialogs, trusted input and controls inside other frames require separate interaction.

- `ams_controls {query, offset, limit}` inspects controls. Call `ams_act {action, id}` with click, hover, context, focus, key or set. Reinspect after UI changes. Use gesture with board-local points to click or drag on the canvas.
- `ams_toolbar` toggles physics, pcomp and modular. `ams_body` assigns physical roles and collision masks. `ams_physics` exposes simulation settings, joint placement, playback, stepping and worker frame state.
- `ams_circuit` creates, inspects, edits and simulates projects. Use the returned circuit board id for sketch, run and stop.
- `ams_pi {action:"start", tasks:[...]}` submits a checklist when Pi and Studio tools are selected. Poll with action status or interrupt with stop. The originating agent should verify the result with `ams_wb_state`, `ams_get` or `ams_snapshot`.
- Browser shortcuts are `await ams.state({query})`, `await ams.act(args)`, `await ams.readTurn()` and `await ams.answerTurn(id, text)`. WebMCP registers each tool individually where available, falling back to provideContext.

```js
await ams.callTool('ams_physics', {action:'enable', clock:'free'})
await ams.callTool('ams_physics', {action:'place', joint:'rope'})
await ams.act({action:'gesture', points:[[200,200],[350,350],[500,500]]})
await ams.callTool('ams_physics', {action:'step', frames:10})
```

Run `node scripts/check-agents.mjs http://127.0.0.1:3017/` against a dedicated local development server to exercise Chrome and stdio MCP. The test uses a disposable profile and a scripted external reply. It does not download Pi.

## Three ways in

| Where the agent runs | How | Notes |
|---|---|---|
| Inside the page (DevTools, an in-page agent, the Claude browser pane) | `await ams.callTool('ams_wb_state')`, `ams.listTools()` | `window.ams` / `window.webmcp` |
| A browser with WebMCP (`navigator.modelContext`) | registered automatically | same tools |
| Claude Code or any MCP client | stdio server `src/mcp/mcpServer.js` (`npm run mcp`; `.mcp.json` registers it as `ams`) | relays to the newest open studio tab through the dev server |

The relay is dev-only. `vite.config.js` serves `/__ams/tabs`, `/__ams/tools` and `POST /__ams/call {name, args}`. The page connects by HTTP long polling. Start it with `npm run dev -- --host 127.0.0.1 --port 3017 --strictPort` and keep one tab open. `AMS_STUDIO_URL` points the stdio server elsewhere. With no tab open, only the older offline tools work. `ams_studio_status` shows which tabs are connected.

Image results (data URLs) come back as MCP image content, so an agent can see what it made.

## Classic editor tools

**State and UI**
- `ams_get_state` returns everything on screen: engine, model, medium, canvas, render options, tab, candidates, continuous mode, reference and assets folder.
- `ams_screenshot` returns the preview, a given candidate, or the painting.
- `ams_set_tab`, `ams_set_theme`.
- Escape hatches for anything not covered: `ams_ui_query` (CSS selector), `ams_ui_click` (selector or button text; confirm and prompt dialogs are answered), `ams_ui_set` (sets a value and fires input + change).

**Engines**
- `ams_list_engines`, `ams_set_engine` (with an optional model).
- `ams_load_model` downloads and loads a WebGPU model, with progress shown in the app.

**Canvas and render**
- `ams_set_medium`: flat, watercolor, pixel or ascii.
- `ams_set_canvas`: size, and aspect as `w:h` or `ref`.
- `ams_set_variation`.
- `ams_set_render_options`: every field of the options popover.

**Generation**
- `ams_generate_round` types the prompt, presses Generate and waits for the round.
- `ams_candidate_action`: select, variations, continue, critique (with feedback), compare_media, animate, start_over.
- `ams_list_examples`, `ams_load_example`, `ams_export_p5`.
- The older tools remain: `ams_generate`, `ams_rate_candidate`, `ams_grade_candidates`, `ams_get_candidate`, `ams_set_program`, `ams_render_program`, `ams_evaluate_rewards`, `ams_get_dataset`, `ams_train_model`, and the rest.

**Reference and continuous mode**
- `ams_list_references`.
- `ams_set_reference`: a bundled id, an asset id, a URL or data URL, or the webcam.
- `ams_set_reference_view`: fit, overlay, and sampling for live sources.
- `ams_live_set` sets any continuous-mode control.
- `ams_live_control`: play, stop, pause, resume, clear, and `step` (advances the simulation even when the tab is hidden and frames are throttled).
- `ams_live_snapshot`: png, txt or program.
- `ams_live_record`: start, then stop to get a gif or mp4 back.
- `ams_export_continuous`.

**Assets**
- `ams_assets_list` (with search), `ams_asset_get` (image and program).
- `ams_asset_add`: from the preview, the painting, a candidate, or a URL.
- `ams_asset_update`, `ams_asset_delete`, `ams_asset_folder` (create, rename or open), `ams_asset_export`.

**Workbench: scenes, boards and pages** (the workbench at `/`)
- `ams_scene`: list, new (empty, or from a process document), open, duplicate, delete, move, and get (another scene's document without opening it).
- `ams_board`: list, add, update (title, size, place, paper, text, and the opt-in `mask` (crop to the board), `maskWith` (`{ source | board, mode: luma | alpha, invert, feather, res, fx }`), `fx` (post effects on its picture) and `sourceFx` (on the source under it); `ams_vocabulary` lists the effects and their parameters), move in the sequence, delete (marks go to the blackboard unless deleted too), go, train (the board models learn from), assign marks to a board, and code (run the board's own score into it).
- `ams_add` takes `board`: points are then relative to that board. `ams_get`, `ams_snapshot` and `ams_process_sheet` take `board` too.
- `ams_board` update also takes `hideLabel` (no title above the board), `hideBorder` (no shadow or frame line; with both the board is only structure and draws just its marks), `locked` and `hidden`; `ground` (the paper) takes any color, `transparent`, or an 8-digit hex with opacity.
- `ams_grid`: read or set the grid: `show` (off | paper | everywhere), `style`, `spacing` (whole numbers), `subdivisions`, `color` (any color, transparent), `snap`, `snapMode`. `ams_ui` with `all: false` is zen mode (Alt+Z by hand): only the canvas.
- `ams_page`: the drawing as a self-contained HTML page (every board with its picture, process view, replay, text and live code), with an intro.
- `ams_active_brush`: the Brush tool's active brush and its slots (Alt+Shift+1–9 by hand), for drawing or performing alongside a person. Use `{action:"set", id:"pen", stroke:"red", activate:true}` to select Pen and set the next stroke without recoloring existing marks. Read back `scene`, `title`, `tool`, `brush` and `stroke` with `ams_wb_state`.
- `ams_add` also takes `path` (`smooth` | `straight`) and, instead of points, a `shape` (`circle` | `rect`) with `box` `[x0, y0, x1, y1]`, `sides` (circle, 3–64, default 12) and `round` (rectangle, 0–1, 1 a pill): a plane mark made by the same geometry as the Circle and Rectangle tools. A smooth circle is round and a straight one is a polygon; a rectangle is always straight. `ams_update` takes `path` too (`straight`, or `null` for smooth).
- `ams_shape`: the shape tools' settings (right-click Circle or Rectangle): get, or set `{tool: circle | rect, sides, round}`, for the next shapes drawn by hand.
- `ams_path`: smooth or straight as the backtick (straight) and tilde (smooth) keys do: with a drawing tool it is the tool's state, kept for the next strokes (and the stroke being drawn takes it); with Select or Direct it changes the selected marks. `get` returns each tool's path.
- `ams_view` takes `tool` (select, direct, hand, laser, board, point, line, gesture, guide, plane, circle, rect, note, brush, sculpt) and `cycle` (select, line, plane, brush, sculpt: step through that stack, as Shift+V, Shift+1, Shift+2, Shift+B and Shift+S do). `ams_wb_state` includes `shapes` and each tool's `paths`.
- In scores, `board('Title')` makes a board (if new) and later marks land on it, in fractions of that board.

**Sound: the modular synth**
- `ams_patch`: the Patch tab's patch (modules and cables as data): get, example, add, remove, connect, disconnect, settings, set, audition.
- `ams_modular`: the synth drawn on the canvas (the Modular toolbar): modules are boxes, cables are paths whose ends follow their ports. list, add (`from` cables it from a module), plug (`slot`: notes, input, input_N, `mod:<setting>` with an `amount`), unplug, settings, example (euclid, grid, drone, band, arecibo), remove. Both play together; settings can be keyed with `ams_keys` at `patch:<module id>.<setting>`.

## Films, cameras and keyframes (making films and explainers)

Three tools drive the camera system (details in [films.md](films.md) and [camera-plan.md](camera-plan.md)):

- `ams_film { action: guide | list | check | open | render, name | spec }`: a film is data (beats with a board, a camera pose, narration, a code card, keyframed sketch controls). `guide` returns the format; `check` finds missing boards and code anchors without building; `open` builds the lesson scene, the film's own sketches and its take on the Timeline (voiced, not rendered); `render` also writes `exports/film/<id>.mp4`, `.html` (the film in one page with captions and chapters), `.vtt`, `.notes.md` and `.take.json` (dev server only, takes minutes). Pass a `spec` object to make a new film; `name` opens one of `moon`, `silhouette`, `threejs`, `pointillism`, `condense`.
- `ams_camera { action: list | add_camera | set_camera | shot | cut | render }`: cameras (a vertical short is a 1080×1920 camera), shots (a camera over a stretch of time on a board or a region, with a pose that can move, and focus and blur for depth of field), cuts (which camera is on air), and a frame by frame render of the open take.
- `ams_keys { action: list | set | remove | clear | value, address }`: keyframes on any parameter: `board:<id>.opacity|depth|light|x|y|width|height`, `mark:<id>.<prop>`, `shot:<clip>.z|dx|dy|focus|blur`, `ctl:<board>.<name>` (a sketch control declared `let name = 1 /* 0..1 */;`). `follow {address, signal, lo?, hi?, release?}` makes the parameter follow the Timeline's sound (the signals of `ams_audio`) between lo at silence and hi at full, with no keys.
- `ams_notes { action: list | text | add | edit | delete | transcribe }`: annotations on the open take, markers with notes kept on clips (kind `note`, `feedback` or `instruction`; speech turned to text lands here too). `list` returns each with its clip and take time, `text` the same as lines; `add {clip | at, offset?, text, kind}`. An `instruction` note is for the agent to act on, then delete or change to a note. `transcribe {clip, as: notes | track | both}` turns an audio clip's speech into text with times (Whisper, here, English): notes on the clip, or clips on a Transcript track.
- `ams_audio { action: list | analyse | signal | lane | view | onsets }`: listen to the sounds on the open take. `analyse {clip}` returns the tempo guess, onset times (ms), how loud bass, mid and treble are and the loudest second; `signal {name, at}` a value 0..1 (`level | pitch | clarity | bass | mid | treble | onset | centroid | band0..band7 | fft0..fft63`); `lane {clip, name}` puts it on a track; `view {clip, as: waveform | spectrogram}`; `onsets {clip}` marks them as notes. Sketches read the same as `source('sound')` (`ams_source add {kind: 'sound'}`).

For a recording turned into a shorter film: `ams_timeline {action: "open"}` the take, `{action: "summary"}` for a first cut, then `ams_camera` for shots and a vertical camera, `ams_keys` for curves, `ams_camera {action: "render"}` for the MP4. The slash command `/film <name> [render]` does the same for the films that exist.

## The agent as engine in Classic

Engine **Agent (MCP)** makes the agent the model.
1. `ams_agent_brief {prompt, parent?, feedback?}` returns what an in-app engine would be told: system prompt, a user prompt per candidate with its variation directive, the medium's coordinate system, and the parent program.
2. Write programs (`{version: 1, actions: [...]}`), then call `ams_agent_submit {prompt, programs, parent?, model?}`. They become a normal round: rendered, rateable, usable for variations and datasets. `model` labels the candidates, e.g. `claude-opus-5-5`.
3. If a user presses Generate with the Agent engine selected, the round waits. `ams_agent_pending` returns its brief, and `ams_agent_submit` answers it.

This lets a frontier model produce training data in the studio's own format, with human or agent ratings attached. Rounds are logged in the session like any other, for `ams_get_dataset`.

## Part labels in programs

Label the key parts of a program with comments, not every line:

```
// background
background #efe1c2
// sun
fill #c8402f
circle -0.55 -0.6 0.22
// bow
stroke #231f20 1.6
polyline 0.44,-0.56 0.54,-0.44 0.57,-0.24
```

In JSON this is `{"op":"comment","text":"bow"}`, and a single action can also carry `"note"`. They are never drawn. They survive the DSL, JSON and SVG round trip, and engine prompts ask for them. They make programs readable, and they give training data a map from words to parts of a drawing.

## Reference as prompt

The **Prompt** menu next to the prompt box chooses what engines receive:

| Mode | What is sent |
|---|---|
| Text | the typed prompt |
| Text + reference | the prompt plus the reference image (cropped to the canvas aspect, JPEG up to 768 px) |
| Reference only | the image, with a short built-in text |
| Describe ref → text | the current model describes the reference; the description fills the prompt box (you can edit it), then generates |
| Describe ref → text + reference | the description plus the image |

- **Engines that take images:** OpenRouter and OpenAI-compatible (vision models), Ollama (vision models), and WebGPU LFM2.5-VL. The Agent engine receives the image as `referenceImage` in its brief.
- **Describing:** these engines also implement `describe()`. MCP has `ams_set_prompt_mode`, `ams_describe_reference`, and `promptMode` on `ams_generate_round`.
- **Other engines:** models without image input get the text only. WebGPU logs a warning.

## Commands (what the keys and the command palette do)

- `ams_commands { query? }`: the registry (every shortcut command, the palette's own entries, the slash commands), ranked for the query with the current selection as context.
- `ams_command { id, arg? }`: run one by id, exact name, `/slash arg`, or a plain phrase about the selection ("change the fill to red", "hatch it", "opacity 50"). It acts on the selection like the user's own key. See [quick-commands.md](quick-commands.md).
