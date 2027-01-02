# DDA500 · Creative Practice with AI · FA26

[Open the 15 classes in Learn](http://127.0.0.1:5256/?learn=dda500-fa26) or start with [Teach a color boundary](http://127.0.0.1:5256/?learn=dda500-fa26-07&mode=guide). To run the local studio, use `npm run dev -- --host 127.0.0.1 --port 5256 --strictPort` from the project root.

## Semester plan

The section 01/02 FA26 syllabus supplies the Wednesday meeting pattern, weekly subjects, due weeks and grading weights. The dates follow the [Pratt calendar](https://www.pratt.edu/academics/academic-calendar/), August 26 through December 9 with November 25 off. The exercises, prompts, pacing and teaching cues are proposals.

The [lecture archive](https://languel.github.io/dda500-fall-26-portfolio/) groups examples by subject. Its seven demos have their own numbering. A link to *Agents* in week 4, for example, opens lecture 3. The semester follows the syllabus order. The [studio notes](https://languel.github.io/dda500-fall-26-portfolio/notes/studio.html) provide examples of documentation across media.

| Week | Due | Suggested evidence |
| --- | --- | --- |
| 3 · Sep 9 | A1 · Problem solving | A position on Vinge in about 300 words and a process account. The syllabus also assigns the Chiang and Ken Liu essays in week 2. |
| 5 · Sep 23 | A2 · Creating and using tools | Project and deployed links, a repeatable test and a record of human and agent decisions. |
| 8 · Oct 14 | A3 · From prototype to outcome | A storyboard, rough cut, one repair and finished export. |
| 9 · Oct 21 | Final proposal | An audience experience, test, dependencies and fallback. |
| 10 · Oct 28 | A4 · But is it (good or legal) art? | A salon comparison, wall label and source record. |
| 12 · Nov 11 | A5 · Research the frontier | A paper, demo and announcement compared with a test and failure case. |
| 15 · Dec 9 | A6 · Final project | Work, exhibition ZIP, video, PDF, stills and portfolio. See the [final guide](https://languel.github.io/dda500-fall-26-portfolio/notes/final-project.html). |

## Teaching a class

- Open **Class plan** for the reference, discussion, demo cue, studio work, critique, exit question and deadline. Lecture notes and class demos open the published material. Weeks 5, 6 and 8 also link to the existing Diffusion, Web Audio and Three.js courses.
- **Guide me** pauses for observation, a prediction, a change to a live setting, studio work and critique. Choose **Code** to edit the sketch, or use the menu on step 3. On smaller screens **Brief** opens the prompt and discussion separately.
- **Try it myself** holds back hints until requested. **Show me** demonstrates the lesson. Within a practice step, **Show me** returns to the attempt and **Do it for me** counts as assistance.
- **Assess** checks one setting. Judge the work in critique. **Report** records independent and assisted attempts. **Keep lesson scene** persists the new scene. **Restore starting scene** returns to the original. Finish a lesson before opening another link.
- The sketches run locally. Instructor prompts are text for use in a separate studio activity. No model, agent, sensor or upload is invoked by the exercises. Week 6 uses a click to play quiet synthesized noise. Week 8 needs WebGL. Week 15 illustrates a missing file and requires a separate test of the actual exhibition archive.

## Edit and test

Edit weeks 1–5 in `foundations.js`, weeks 6–10 in `studio.js` and weeks 11–15 in `final.js`. The calendar, assignments, lecture links and p5 wrapper are in `course.js`. The first control option is the initial value. Use a different option for `target`. The same data drives the native course, offline HTML, instructor PDF, student workbook and downloadable sketches.

With the studio running, run these from the repository root. Set `CHROME` if the Chrome executable is in a nonstandard location.

```sh
npx vitest run test/lessonDda500.test.js test/lessonDda256.test.js
export AMS_LEARN_OUT="$(mktemp -d)"
node scripts/check-dda500.mjs
node scripts/dda500-guide.mjs
node scripts/dda500/check-guide.mjs
```

The first browser run uses a fresh profile and captures the before and after frames. The guide generator writes `exports/dda500-fa26/`. Pass a different studio base URL to the first two Node commands to test a preview or change the lesson links. The last command tests the actual archive with networking disabled, including the rendered counts, all menu settings and downloads.

Use `DDA500-FA26-workbook.pdf` for student handouts. The instructor PDF includes answers. The ZIP includes both copies, 15 starters, the process note template, the p5 license and the self-contained `index.html`. In that file, **Run here** works offline. Download notes before closing the tab. The external lecture materials require a connection and the Learn links require a running studio.

