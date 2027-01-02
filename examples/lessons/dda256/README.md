# DDA256 · Creative Coding I · FA26

Start the studio with `npm run dev -- --host 127.0.0.1 --port 5256 --strictPort`. Open [the semester](http://127.0.0.1:5256/?learn=dda256-fa26) in Learn. Each class has a plan, a live sketch and a code editor. The [pointillism exercise](http://127.0.0.1:5256/?learn=dda256-fa26-07&mode=guide) uses the [Seurat image from Sampling](../sampling/media/RIGHTS.md). Opening it adds the image to local Assets for reuse.

The FA26 section 01 syllabus gives 15 weekly topics and a Monday/Wednesday meeting pattern. This experiment pairs consecutive meetings from the [Pratt calendar](https://www.pratt.edu/academics/academic-calendar/), including October 12 and the final critique week. September 7 and November 25 are off. Dates, class splits, exercises and Special Topics are proposed. The assignment table puts Drawing Machine in week 3 and the calendar puts it in week 4. The plan uses a week 3 test and week 4 review. If, Then… only has a title and due week in the syllabus.

## In class

- **Show me** runs a demonstration. Use **Take over** to work on the current step.
- **Guide me** pauses for observation, a prediction, an edit, studio work and critique. Choose **Sketch** to interact or **Code** to type. On smaller screens they share the same space.
- **Try it myself** keeps the task visible and holds back hints until requested.
- **Assess** checks the prescribed practice edit by comparing JavaScript tokens. Comments and spacing may differ. Other solutions can work and still miss the check. Judge the open studio work in critique.
- **Report** distinguishes independent checks and assistance. **Keep lesson scene** keeps the work. **Restore starting scene** drops the practice scene. Finish a lesson before opening a different link.
- The sound example waits for a click. The body input example uses the pointer. No camera or microphone is needed. Portfolio examples, class demos and reading links open external resources.

## Edit and test

Edit weekly notes and dates in `course.js`. The four study files provide the starter sketches and prompts. Each edit must match one unique expression. The runtime in `src/workbench/learn/dda256.js` turns each study into five native Learn steps.

With the local server running, run these from the repository root. Set `CHROME` if Chrome is installed in a nonstandard location.

```sh
npx vitest run test/lessonDda256.test.js
export AMS_LEARN_OUT="$(mktemp -d)"
node scripts/check-dda256.mjs
node scripts/dda256-guide.mjs
```

The browser check captures previews and tests all three modes in a temporary profile. The guide script writes a standalone HTML teaching copy with downloadable sketches and a printable PDF to `exports/dda256-fa26/`. Pass a different studio base URL as the first argument to both scripts to test a preview build or change the lesson links. Running the guide script without `AMS_LEARN_OUT` makes a text-only copy.
