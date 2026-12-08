/** Each piece uses Walzer's built-in synth voices and the AMS scene clock. */
export const WALZER_SNIPPETS = [
  {
    id: 'tidal-glass', title: 'Tidal Glass · Ambient', note: 'Long envelopes, slow filter motion and intensity layers',
    code: `// Eight-bar swells. The score's energy signal brings the upper layer forward.
floor: note("<c2 c2 ab1 f1>").slow(2).s("sine")
  .attack(1.2).release(2).gain(.19)
cloud: note("<[c4,eb4,g4,d5] [ab3,c4,eb4,g4] [f3,ab3,c4,g4] [g3,bb3,d4,a4]>")
  .slow(2).s("triangle").attack(2).release(2.5)
  .lpf(sine.range(660, 1900).slow(8)).lprate(.17).lpdepth(.7)
  .room(.6).pan("-.3 .3").gain(.075)
glint: note("<~ [g5 ~ d6] ~ [eb5 ~ c6]>").s("sine")
  .attack(.08).release(1.3).room(.65).intensity(.66).gain(.1)
`
  },
  {
    id: 'shifted-cells', title: 'Shifted Cells · Minimalism', note: 'Two repeating cells slip across each other',
    code: `// One cell repeats every bar. The other gains one sixteenth every two bars.
left: note("c4 g4 eb4 g4 d4 g4 eb4 g4").fast(2).s("triangle")
  .decay(.1).sustain(.25).release(.06).pan(-.55).gain(.13)
right: note("c5 g5 eb5 g5 d5 g5 eb5 g5").fast(2)
  .late("<0 0 .0625 .0625 .125 .125 .1875 .1875>")
  .s("sine").decay(.09).sustain(.2).release(.08).pan(.55).gain(.11)
anchor: note("<c3 ~ ab2 ~>").s("triangle").release(.22).gain(.13)
`
  },
  {
    id: 'splice-pressure', title: 'Splice Pressure · Breakcore', note: 'Alternating fills, reversed subdivisions and rapid retriggers',
    code: `// Try 175–190 BPM in AMS. The last bar turns the drum grid inside out.
kick: s("<[kickSynth ~ ~ kickSynth ~ ~ kickSynth ~] [kickSynth ~ kickSynth ~ ~ kickSynth ~ ~] [kickSynth ~ ~ kickSynth kickSynth ~ ~ ~] [kickSynth*2 ~ ~ kickSynth ~ kickSynth*3 ~ kickSynth]>").gain(.63)
snare: s("<[~ ~ snareSynth ~ ~ snareSynth snareSynth ~] [~ ~ snareSynth ~ snareSynth*3 ~ snareSynth ~] [~ ~ snareSynth ~ ~ ~ snareSynth*2 ~] [~ snareSynth*3 ~ snareSynth*2 ~ snareSynth*4 ~ snareSynth]>").gain(.49)
cut: s("hatSynth*16").gain(".15 .06 .28 .08").pan("-.55 .55").every(4, p => p.rev().fast(2))
rush: note("<c3 eb3 db3 g2>").s("sawtooth").lpf("510 960 380 1550")
  .fast(2).decay(.12).sustain(.22).gain(.14)
`
  },
  {
    id: 'night-bus', title: 'Night Bus · Drum & Bass', note: 'Two-step drums, a syncopated sub and periodic drum fills',
    code: `// Try 165–178 BPM in AMS. Follow the gaps between the kick and the sub.
kick: s("<[kickSynth ~ ~ ~ ~ kickSynth ~ ~] [kickSynth ~ ~ kickSynth ~ ~ ~ ~]>").gain(.7)
backbeat: s("~ snareSynth ~ snareSynth").gain(.53)
hats: s("hatSynth*8").gain(".2 .07 .14 .1").pan("-.25 .25")
ghost: s("~ ~ ~ [~ snareSynth*3]").gain(.2).during("3-4 7-8")
sub: note("<[~ f1 ~ f1 ab1 ~ eb2 ~] [~ f1 ~ c2 ~ eb2 ~ e2]>")
  .s("sine").attack(.01).release(.15).gain(.3)
air: note("<[f4,ab4,eb5] ~ [db4,f4,c5] ~>").s("triangle")
  .attack(.3).release(.7).lpf(1200).room(.45).gain(.065)
`
  },
  {
    id: 'broken-clock', title: 'Broken Clock · IDM', note: 'Euclidean layers, parameter patterns and asymmetrical echoes',
    code: `// The three pulse counts leave different holes in the same bar.
low: s("kickSynth(3,8)").gain(.57)
ticks: s("hatSynth(5,16,2)").gain(".08 .21 .12").pan("-.6 .45 .1")
rim: s("snareSynth(4,11,3)").gain(.22).room(.23)
glass: note("<[d5 f5 a5 e6] [eb5 g5 bb5 d6]>").euclid(5, 13)
  .s("sine").gain(.15).decay(.08).sustain(.15)
  .pan("-.55 .55 .1").delay(.34).delaytime(.19).delayfeedback(.36)
`
  },
  {
    id: 'after-hours', title: 'After Hours · Lounge / Nu Jazz', note: 'Extended voicings, swung hats and a walking turnaround',
    code: `// Try 82–102 BPM in AMS. The hat divides its beat in three for swing.
keys: note("<[d4,f4,a4,c5,e5] [g3,f4,a4,b4,e5] [c4,e4,g4,b4,d5] [a3,g4,bb4,c#5,f5]>")
  .s("triangle").attack(.018).decay(.3).sustain(.28).release(.48).room(.35).gain(.08)
walk: note("<[d2 f2 a2 ab2] [g2 a2 b2 db3] [c3 b2 g2 bb2] [a2 g2 f2 eb2]>")
  .s("triangle").lpf(780).decay(.23).release(.1).gain(.26)
brush: s("~ snareSynth ~ snareSynth").lpf(1750).gain(.22)
swing: s("[hatSynth ~ hatSynth]*4").gain(".13 .05").pan(.26)
spark: note("<~ [~ a5 ~ e5] ~ [g5 ~ eb5 ~]>").s("sine").room(.45).gain(.11)
`
  },
  {
    id: 'crooked-courtyard', title: 'Crooked Courtyard · Balkan 7/8', note: '2+2+3 accents, an open-fifth drone and Hijaz colours',
    code: `// Set the AMS signature to 7/8. Pulses group as 2 + 2 + 3.
feet: s("kickSynth ~ kickSynth ~ kickSynth ~ ~").gain(".66 .51 .58")
hands: s("~ hatSynth ~ hatSynth ~ snareSynth hatSynth").gain(".17 .22 .31 .15")
drone: note("<[d2,a2] [eb2,bb2] [d2,a2] [c2,g2]>")
  .s("triangle").lpf(660).release(.28).gain(.14)
reed: note("<[d5 eb5 f#5 g5 a5 g5 f#5] [eb5 f#5 g5 bb5 a5 g5 eb5] [d5 f#5 a5 g5 f#5 eb5 d5] [c5 eb5 g5 eb5 f#5 eb5 d5]>")
  .s("sawtooth").lpf(1440).attack(.015).release(.12).gain(.13)
`
  }
];
