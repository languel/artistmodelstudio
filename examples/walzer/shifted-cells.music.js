// Shifted Cells · 112 bars · 3:30 at 128 BPM in 4/4
// AMS: set the scene tempo to 128 and start at the beginning of the Timeline.
// Bars 0–16 Statement / 16–48 Phase / 48–64 Suspension
// 64–88 Cross-accent / 88–104 Return / 104–112 Coda

const cell = note("c4 g4 eb4 g4 d4 g4 eb4 g4");
const highCell = note("c5 g5 eb5 g5 d5 g5 eb5 g5");
const shift = "<0 0 .0625 .0625 .125 .125 .1875 .1875 .25 .25 .3125 .3125 .375 .375 .4375 .4375>";
const pluck = p => p.s("triangle").attack(.004).decay(.10).sustain(.24).release(.09);
const bell = p => p.s("sine").attack(.009).decay(.14).sustain(.13).release(.19);

const pulse = pluck(arrange(
  [48, cell.fast(2)],
  [16, note("c4 ~ eb4 ~ d4 ~ g4 ~")],
  [24, note("c4 g4 d4 eb4 g4 d4 eb4 g4 c5 g4 eb4").fast(2)],
  [16, cell.fast(2)],
  [8, note("<[c4 g4 eb4 g4] [c4 ~ g4 ~] [eb4 ~ d4 ~] [c4 ~ ~ ~]>")]
)).pan(-.42).gain(.14);

const offset = bell(highCell.fast(2).late(shift))
  .pan(.46).gain(.115).during("8-48");
const cross = pluck(note("c5 ~ g5 ~ eb5 g5 ~ d5 ~ g5 eb5").fast(2))
  .pan(.52).gain(.11).during("64-88");
const returnVoice = bell(highCell.fast(2).late("<.25 .1875 .125 .0625 0 0 0 0>"))
  .pan(.46).gain(.105).during("88-104");

const foundation = note("<c3 ~ ab2 ~ c3 ~ f2 g2>").s("triangle")
  .attack(.08).release(.28).gain(.13).during("16-48 64-104");
const suspension = note("<[c3,g3,d4] [ab2,eb3,c4] [eb3,bb3,f4] [g2,d3,a3]>")
  .slow(4).s("sine").attack(.45).release(.9).gain(.11).room(.36).during("48-64");
const afterimage = bell(note("<[g5 ~ eb5 ~] [d5 ~ g5 ~] [eb5 ~ ~ ~] [c5 ~ ~ ~]>"))
  .delay(.22).delaytime(.28).delayfeedback(.28).gain(.105).during("104-111");
const close = note("[c3,g3,c4]").s("sine").attack(.05).release(1.5).gain(.115).during("111-112");

export default song({ title: "Shifted Cells · Long Form", bpm: 128, bars: 112, loop: false, tail: 2, master: { gain: 1.5 } },
  { pulse, offset, cross, returnVoice, foundation, suspension, afterimage, close });
