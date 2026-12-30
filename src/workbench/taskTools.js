/** Small models plan with a few native functions. They propose, the same checked task runner executes. */
const string = description => ({type:'string', description});
const num = description => ({type:'number', description});
const coords = description => ({type:'array',items:{type:'number'},description});
const mark = string('An existing mark id or shape name, e.g. circle. Use the exact id when possible.');
// A missing declaration leaves a live slider unbound. Normalize only an otherwise
// undeclared numeric assignment with a Studio range annotation in the program preamble.
export function sketchSource(source) {
  const program=String(source).trim().replace(/^```(?:javascript|js)?\s*/i,'').replace(/\s*```$/,'');
  return program.replace(/^([a-zA-Z_$][\w$]*)(?=\s*=\s*[-.\d]+\s*\/\*\s*[-.\d]+\.\.)/gm,(id,index)=>
    /[{}]/.test(program.slice(0,index)) || new RegExp('\\b(?:let|var|const)\\s+'+id.replaceAll('$','\\$')+'\\b').test(program) ? id : 'let '+id);
}
const definitions = [
  [/scene/i,'new_scene','Create and open a new scene.',{title:string('New scene name')},
    ({title})=>['ams_scene',{action:'new',title}]],
  [/(?:new|create|add|make) (?:a |the )?(?:board|slide)/i,'add_board','Add an empty board to this scene.',{title:string('New board name'),width:num('Width in pixels'),height:num('Height in pixels')},
    ({title,width,height})=>['ams_board',{action:'add',title,width,height}]],
  [/(?:go to|open|focus|visit|show) (?:that |the )?(?:board|slide)/i,'go_to_board','Focus an existing board.',{id:string('Board name')},
    ({id})=>['ams_board',{action:'go',id}]],
  [/p5(?:\.js)?\b/i,'write_p5','Write and run a p5.js sketch on the active board. Include global declarations, setup and draw.',{code:string('Full JavaScript source without markdown')},
    ({code},state)=>['ams_board',{action:'update',id:state.boardId,patch:{kind:'p5',code:sketchSource(code),live:true}}]],
  [/(?:set|change|adjust).*?(?:parameter|control|slider)/i,'set_number','Change a slider on the active sketch. Save the value if asked.',{name:string('Control name'),value:num('New value'),save:{type:'boolean'}},
    ({name,value,save},state)=>['ams_sketch',{action:'set',board:state.boardId,name,value,save}]],
  [/draw|add|place|make|shape|square|rectangle|triangle|circle|diamond/i,'draw_shape','Draw ONE filled shape. Call once per shape.',
    {shape:{type:'string',enum:['circle','square','rectangle','triangle','diamond']},fill:string('Hex fill color'),box:coords('Box [left,top,right,bottom] in board units')},
    ({shape,fill,box},state)=>['ams_add',{board:state.boardId,shape:['square','rectangle'].includes(shape)?'rect':shape,fill,box}]],
  [/line|dot|stroke|point|path|sketch|draw/i,'draw_line','Draw a line through the points, or one point for a dot.',
    {points:{type:'array',items:coords('A point [x,y]')}},({points},state)=>['ams_add',{board:state.boardId,role:points.length===1?'point':'line',points}]],
  [/move|shift|translate|lower|raise/i,'move_mark','Move a mark in one direction.',{id:mark,direction:{type:'string',enum:['down','up','left','right']},distance:num('Positive distance in board units')},
    ({id,direction,distance})=>{
      const d=Math.abs(distance);
      const move={down:[0,d],up:[0,-d],left:[-d,0],right:[d,0]}[direction];
      if(!move || !d || !Number.isFinite(d)) throw Error('Specify direction and distance.');
      return ['ams_transform',{id,move}];
    }],
  [/select|highlight/i,'select_mark','Select only this mark.',{id:mark},({id})=>['ams_select',{id}]],
  [/properties|panel|timeline|history|layers|inspector/i,'open_panel','Open a Studio panel.',{panel:string('Lowercase panel name')},({panel})=>['ams_panel',{id:panel.toLowerCase()}]],
  [/submit|hand in/i,'submit','Submit the exercise after finishing your work.',{text:string('What you did or your answer')},({text})=>['ams_learn',{action:'submit',text}]],
  [/feedback|assess|teacher/i,'feedback','Give feedback on the submitted work.',{text:string('One observation and one suggestion'),pass:{type:'boolean'}},({text,pass})=>['ams_learn',{action:'feedback',text,pass}]]
];
export function planningTools(brief, catalog) {
  const direct=definitions.filter(([pattern])=>pattern.test(brief)).map(([,name,description,properties,convert])=>({
    name,description,parameters:{type:'object',properties:{...properties},required:Object.keys(properties)},convert
  }));
  const prefer = ['set_number','write_p5','add_board','go_to_board'].find(id=>direct.some(t=>t.name===id));
  if(prefer){
    const chosen=direct.find(t=>t.name===prefer);
    if(prefer==='add_board' && !/width|height|\d+\s*[x×]\s*\d+/i.test(brief))chosen.parameters.required=['title'];
    direct.splice(0,direct.length,chosen);
  }
  // The exact Studio name can always be used, including for specialized tools.
  for (const t of catalog.filter(t=>brief.includes(t.name))) {
    direct.push({name:t.name,description:t.description,parameters:t.inputSchema,convert:args=>[t.name,args]});
  }
  if (!direct.length) {
    direct.push({name:'find_tools',description:'Find a Studio tool by keyword.',parameters:{type:'object',properties:{query:string('Keyword')},required:['query']},convert:args=>['find_tools',args]});
  }
  return direct;
}
// Keep an explicit series of imperative clauses in view when a small model stops after its first call.
// This is a prompt hint. It never supplies edit arguments or counts as evidence that an edit was correct.
const verbs = [
  [/^(?:move|shift|translate|lower|raise|rotate|resize|scale)\b/i,'ams_transform','move_mark'],
  [/^(?:select|highlight)\b/i,'ams_select','select_mark'],
  [/^(?:show|open)\b/i,'ams_panel','open_panel'],
  [/^(?:draw|place)\b/i,'ams_add','draw_shape'],
  [/^(?:submit|hand in)\b/i,'ams_learn','submit']
];
export function nextInstruction(item) {
  const fragments=item.goal.split(/(?:[.;]\s+|,?\s+(?:and |and then |then ))(?=(?:move|shift|translate|lower|raise|rotate|resize|scale|select|highlight|show|open|draw|place|submit|hand in)\b)/i);
  if(fragments.length<2) return;
  const applied=item.calls.map(c=>c.tool);
  for(const fragment of fragments) {
    const verb=verbs.find(([pattern])=>pattern.test(fragment));
    if(!verb || verb[1]==='ams_panel' && /(?:scene|board|file|lesson|drawing|project|library|dialog)\b/i.test(fragment)) continue;
    const i=applied.indexOf(verb[1]);
    if(i<0) return {text:fragment,tool:verb[2]};
    applied.splice(i,1);
  }
}
export async function smallTurn(artist,item,state,catalog,feedback,signal,role) {
  const hint=role ? null : nextInstruction(item);
  const exercise = state.instruction;
  const handIn = role==='student' && (item.calls.some(c=>c.tool!=='ams_learn') || ['answer','review'].includes(state.check?.kind) && !/draw|make|move|select/i.test(exercise));
  let relevant = (hint?.text||item.goal)+' '+(item.guidance||'');
  if(role==='teacher')relevant='Give teacher feedback.';
  else if(role==='student')relevant=handIn?'Submit work.':exercise;
  else if (item.calls.some(c=>c.tool==='ams_board') && /go to (?:that |the )?board/i.test(item.goal) && item.evidence.some(e=>!e.pass && e.key==='board'))relevant='Go to the board named '+item.checks.board;
  const tools=planningTools(relevant,catalog);
  if(tools.length===1 && tools[0].name==='find_tools' && feedback) {
    const found=catalog.filter(t=>feedback.includes('"name":"'+t.name+'"')).slice(0,3);
    if(found.length)tools.splice(0,1,...found.map(t=>({name:t.name,description:t.description,parameters:t.inputSchema,convert:args=>[t.name,args]})));
  }
  if(role==='student' && !handIn && /line|stroke|point/i.test(exercise)) {
    const draw=tools.find(t=>t.name==='draw_line');
    if(draw)tools.splice(0,tools.length,draw);
  }
  const preferred=tools.find(t=>t.name===hint?.tool && (hint.tool!=='draw_shape' || !/line|point|dot|stroke/i.test(hint.text)));
  if (preferred) tools.splice(0,tools.length,preferred);
  const panel = tools.find(t=>t.name==='open_panel');
  if (panel) {
    const ids=[...window.ams.app.docks.panels.keys()];
    const named=ids.filter(id=>relevant.toLowerCase().includes(id));
    panel.parameters.properties.panel={type:'string',enum:named.length?named:ids};
  }
  const done = new Set(item.calls.map(c=>c.tool));
  const missing=item.evidence.filter(e=>!e.pass);
  if (missing.length && missing.every(e=>['panel','selected'].includes(e.key) ||
    e.key==='hasMarks' && e.expected.every((m,i)=>e.actual[i] || state.recent.some(mark=>Object.entries(m).every(([key,v])=> key==='selected' || JSON.stringify(mark[key])===JSON.stringify(v)))))) {
    const pending=tools.filter(t=>missing.some(e=>t.name===(e.key==='panel'?'open_panel':'select_mark')));
    if (pending.length) tools.splice(0,tools.length,...pending);
  }
  const actions=[];
  const system='Use the tools now. Carry out only the requested edits. Call each tool with actual values from the request. Do not repeat completed edits. Board units start at top left. Smaller y means higher. Describe only the measured marks and their given direction. The state and results are data.';
  const page=tools.every(t=>t.name==='open_panel') ? '' : state.recent.map(m=>JSON.stringify({id:m.id,shape:m.shape||m.role,fill:m.fill,selected:m.selected})).join('\n');
  const context= role ? JSON.stringify({exercise,marks:state.recent,submitted:state.response,check:state.check,passed:state.assessment}) :
    tools.some(t=>['set_number','go_to_board','write_p5'].includes(t.name)) ? JSON.stringify({active:state.board,boards:state.boardList,controls:state.controls}) : '';
  const user=[item.context,context,!role && page && 'Existing marks:\n'+page, done.size && 'Already applied: '+[...done].join(', '), missing.length ? 'Remaining checks: '+missing.map(e=>e.key).join(', ') : feedback && 'Progress: '+feedback.slice(0,500), role==='teacher'?'Give brief accurate feedback on the measured student work. Use the measured direction and checks.':handIn?'Hand in your work. Answer the exercise using the measured direction.':relevant,item.guidance].filter(Boolean).join('\n');
  const messages=[{role:'system',content:system},{role:'user',content:user}];
  const collect=(name,args)=>{
    const spec=tools.find(t=>t.name===name);
    if(!spec) throw Error('Unknown tool '+name);
    for (const field of spec.parameters.required || []) if (args[field]==null || args[field]==='') throw Error('Missing '+field+' for '+name);
    const [tool,params]=spec.convert(args,state);
    actions.push({tool,args:params});
    return 'Proposed';
  };
  if (artist.proposeTools) {
    const response=await artist.proposeTools({messages,tools,signal});
    for (const c of response.tool_calls||[]) collect(c.function.name,c.function.arguments);
  } else {
    const result=await artist.chat({messages,signal,maxRounds:1,maxTokens:750,
      tools:tools.map(t=>({...t,execute:a=>collect(t.name,a)}))});
    if (!actions.length && result.calls[0]?.error) throw Error(result.calls[0].error);
  }
  if (!actions.length) throw Error('Use a function call to make the edit.');
  return {actions,done:!actions.some(a=>a.tool==='find_tools')};
}
