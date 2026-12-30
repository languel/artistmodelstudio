/** Optional teaching briefs. Checks are supplied explicitly, never inferred as requirements. */
export const TASK_EXAMPLES = [
  {
    title:'Balance',
    summary:'Draw two shapes, move one and inspect it.',
    steps:[
      {goal:'Create and open a new scene called Balance.',checks:{title:'Balance'}},
      {goal:'On the main board, add a green square filled #338855 on the left, box [100,300,400,600], and a purple circle filled #8844bb on the right, box [600,300,900,600].',
        checks:{marks:2,hasMarks:[{role:'plane',shape:'rect',fill:'#338855',box:[100,300,400,600]},{role:'plane',shape:'circle',fill:'#8844bb',box:[600,300,900,600]}]}},
      {goal:'Move only the purple circle 75 units down. Select only that circle, then open Properties.',
        checks:{marks:2,selected:1,panel:'properties',hasMarks:[{fill:'#338855',box:[100,300,400,600]},{fill:'#8844bb',box:[600,375,900,675],selected:true}]}}
    ]
  },
  {
    title:'A circle with a slider',
    summary:'Write a live sketch and change its radius.',
    steps:[
      {goal:'Create and open a new scene called Scale.',checks:{title:'Scale'}},
      {goal:'Add a board called Lens, width 480 and height 320. Go to that board.',checks:{hasBoard:'Lens',boards:2,board:'Lens',width:480,height:320}},
      {goal:'On Lens write and run a p5.js sketch. Begin with // @panel open on its own line, then let radius = 35 /* 5..120 */; on the next line. In setup create a 480 by 320 canvas. In draw use a #f2e9cf background and a solid #29465b circle centered at [240,160] with diameter radius * 2 and no stroke. Use only local p5 drawing functions.',checks:{board:'Lens',kind:'p5',running:true,controls:{radius:35},defaults:{radius:35},codeIncludes:'circle('}},
      {goal:'Change the live radius control of Lens to 76 and save that value in the sketch. Keep the rest of the code intact.',checks:{boards:2,board:'Lens',running:true,controls:{radius:76},defaults:{radius:76}}}
    ]
  }
];
export const exampleText = example => example.steps.map((step,i)=>(i+1)+'. '+step.goal).join('\n');
