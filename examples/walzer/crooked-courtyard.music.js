// Crooked Courtyard · 144 bars · 3:30 at 144 quarter-note BPM in 7/8
// AMS: set the scene to 144 BPM, 7/8, and start at the beginning of the Timeline.
// Bars 0–16 Drone / 16–40 Dance / 40–56 Kaval reply / 56–88 Tapan break
// 88–104 Drone and kaval / 104–136 Final dance / 136–144 Coda

// Gaida-inspired pipes, kaval-inspired flute and tapan-inspired double-headed drum.
// The dance accents eighth notes 1, 3 and 5. The break plays across that 2+2+3 grouping.
const dance = "16-56 104-136";
const reed = p => p.s("pulse").pw(.34).lpf(1850).lpq(2.1)
  .attack(.012).release(.063).vib("5.5:.065");
const flute = p => p.s("triangle").lpf("1580 2450 1920 2600")
  .attack(.065).decay(.16).sustain(.74).release(.15)
  .vib("4.8:.17").room(.19).pan(.31);

const gaidaDrone = note("<[d2,a2] [d2,a2] [d2,g2] [d2,a2]>").slow(4)
  .s("triangle").lpf(760).attack(.35).release(.46)
  .gain(.145).during("0-56 72-144");
const gaidaCall = reed(note("<d4 [~ f#4 g4 a4] [a4 g4 f#4 eb4] [f#4 eb4 d4 ~]>"))
  .pan(-.24).gain(.123).during("4-16 136-143");
const gaidaDance = reed(note("<[d5 eb5 f#5 g5 a5 g5 f#5] [[f#5 g5] a5 bb5 a5 g5 f#5 eb5] [d5 f#5 a5 g5 [f#5 eb5] d5 eb5] [g5 f#5 eb5 f#5 [eb5 f#5] d5 d5]>"))
  .pan(-.26).gain(.14).during("16-40 104-136");
const gaidaAnswer = reed(note("<[d4 ~ f#4 ~ a4 ~ ~] [eb4 ~ g4 ~ f#4 eb4 d4]>"))
  .pan(-.25).gain(.106).during("40-56 112-136");

const kaval = flute(note("<[~ a4@2 [bb4 a4] g4@2 f#4] [eb4@2 f#4 g4 a4@2 ~] [a4@2 c5 bb4 a4 g4 f#4] [g4 f#4 eb4@2 d4@2 ~]>"))
  .gain(.155).during("8-16 24-56 88-136");
const kavalBreath = s("pink ~ pink ~ ~ pink ~").hpf(1150).lpf(3900)
  .attack(.046).decay(.082).sustain(.1).release(.11)
  .pan(.31).gain(.039).during("8-16 40-56 88-112");
const kavalOpen = flute(note("<d5@2 [~ a4 g4 f#4] [eb4@2 f#4 ~] [g4 f#4 eb4 d4]>").slow(2))
  .gain(.137).during("88-104 136-144");

const tapanBass = s("kickSynth ~ kickSynth ~ kickSynth ~ ~").lpf(740)
  .decay(.25).gain(".58 .42 .51").during(dance);
const tapanStick = s("~ snareSynth ~ hatSynth ~ [snareSynth hatSynth] hatSynth")
  .hpf(1020).decay(.071).gain(".22 .14 .26 .13").during(dance);
const breakBass = s("<[kickSynth ~ kickSynth ~ kickSynth*2 ~ kickSynth] [kickSynth [~ kickSynth] ~ kickSynth kickSynth ~ ~] [kickSynth*2 ~ ~ kickSynth ~ kickSynth*3 ~] [kickSynth ~ kickSynth [~ kickSynth] kickSynth*2 kickSynth kickSynth]>")
  .lpf(850).decay(.26).gain(".63 .48 .59 .52").during("56-88");
const breakStick = s("<[~ snareSynth*2 ~ snareSynth ~ snareSynth*3 hatSynth] [snareSynth*3 ~ snareSynth ~ snareSynth*2 ~ snareSynth*4] [~ snareSynth*4 ~ hatSynth*3 snareSynth ~ snareSynth*2] [snareSynth*2 snareSynth*3 ~ snareSynth*2 snareSynth*4 ~ snareSynth*3]>")
  .hpf(850).decay(.076).pan("-.12 .12 .2").gain(".34 .17 .28 .23")
  .during("56-88");
const breakFlams = s("~ ~ hatSynth*3 ~ snareSynth*6 [hatSynth snareSynth] snareSynth*4")
  .hpf(1700).gain(.19).during("63-64 71-72 79-80 87-88 119-120 135-136");

export default song({ title: "Crooked Courtyard · Long Form", cpm: 144 / 3.5, bars: 144, loop: false, tail: 2 },
  { gaidaDrone, gaidaCall, gaidaDance, gaidaAnswer, kaval, kavalBreath, kavalOpen,
    tapanBass, tapanStick, breakBass, breakStick, breakFlams });
