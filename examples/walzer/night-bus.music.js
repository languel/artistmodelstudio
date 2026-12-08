// Night Bus · 152 bars · 3:30 at 174 BPM in 4/4
// AMS: set the scene tempo to 174 and start at the beginning of the Timeline.
// Bars 0–16 First stop / 16–48 Drop / 48–72 Tunnel / 72–88 Breakdown
// 88–120 Night express / 120–136 Last stop / 136–152 Outro

const drops = "16-48 88-136";
const drums = "8-72 80-144";
const pads = "<[f4,ab4,eb5] [db4,f4,c5] [ab3,c4,g4] [eb4,g4,bb4]>";

const air = note(pads).slow(4).s("triangle").attack(.44).release(.9)
  .lpf("<1350 950 1700 850>").room(.47).gain(.072).during("0-48 72-104 128-152");
const tailLights = note("<[~ c6 ~ ab5] [~ g5 ~ ~] [~ eb6 ~ c6] [~ ~ g5 ~]>")
  .s("sine").attack(.04).release(.32).delay(.29).delaytime(.29)
  .delayfeedback(.34).pan("<-.32 .32>").gain(.105).during("4-16 48-88 120-152");

const kick = s("<[kickSynth ~ ~ ~ ~ kickSynth ~ ~] [kickSynth ~ ~ kickSynth ~ ~ ~ ~]>")
  .gain("<.66 .61>").during(drops);
const backbeat = s("~ snareSynth ~ snareSynth").gain(".48 .53").during(drops);
const hats = s("hatSynth*8").gain(".15 .055 .12 .08")
  .pan("-.28 .23").every(4, p => p.fast(2).gain(.08)).during(drums);
const rim = s("~ ~ snareSynth [~ snareSynth*2]").hpf(1300).decay(.077)
  .room(.2).gain(.19).during("8-16 48-72 80-88 136-144");
const fills = s("[kickSynth ~ ~ kickSynth] [~ snareSynth*3] [kickSynth ~] [snareSynth*4]")
  .gain(".33 .19 .28 .24").during("15-16 31-32 47-48 71-72 87-88 103-104 119-120 135-136");

const sub = note("<[~ f1 ~ f1 ab1 ~ eb2 ~] [~ f1 ~ c2 ~ eb2 ~ e2] [~ db2 ~ db2 ~ c2 ~ ab1] [~ eb2 ~ eb2 g1 ~ e2 ~]>")
  .s("sine").attack(.009).release(.13).gain(.28).during("16-48 56-72 88-136");
const tunnel = note("<[f2 ~ f2 ~] [db2 ~ c2 ~] [f2 ~ ab2 ~] [eb2 ~ e2 ~]>")
  .s("triangle").lpf(380).attack(.06).release(.3).gain(.17).during("48-56 72-80");
const reese = note("<[f2 ~ f2 c3] [db2 ~ eb2 ~] [f2 ~ ab2 ~] [eb2 ~ e2 e2]>")
  .s("supersaw").unison(3).detune(.19).spread(.42).lpf("470 980 670 1450")
  .attack(.024).decay(.18).sustain(.37).release(.13).gain(.105).during("32-48 96-120");
const finalChord = note("[f3,ab3,c4,eb4]").s("triangle").attack(.22).release(1.4)
  .lpf(850).room(.5).gain(.075).during("151-152");

export default song({ title: "Night Bus · Long Form", bpm: 174, bars: 152, loop: false, tail: 2 },
  { air, tailLights, kick, backbeat, hats, rim, fills, sub, tunnel, reese, finalChord });
