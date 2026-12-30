/** Both the tutor and the learner see board-local coordinates. The origin is the upper left. */
export function localPoints(mark,doc) {
  const board = mark.board && doc.boards.find(b=>b.id===mark.board);
  return (mark.points||[]).map(([x,y])=>[x-(board?.x||0),y-(board?.y||0)]);
}

export function lineFacts(points) {
  if(points.length<2)return;
  const first=points[0],last=points.at(-1);
  const [left,right]=first[0]<last[0]?[first,last]:[last,first];
  const start=first.map(Math.round),end=last.map(Math.round);
  if(Math.abs(first[1]-last[1])<.5)return {start,end,direction:'The two ends are level.'};
  const upper=first[1]<last[1]?first:last;
  const side=left[0]===right[0] ? (upper===first?'starting':'final') : (upper===left?'left':'right');
  return {start,end,higher:upper.map(Math.round),direction:'The '+side+' end is higher on the page.'};
}

export function segmentCheck(rule,doc,initial) {
  const {from,to,tolerance=12}=rule;
  const board=doc.boards.find(b=>b.id===rule.board || b.title===rule.board)?.id || rule.board || 'main';
  const ids=new Set(initial.map(e=>e.id));
  const lines=doc.elements.filter(e=>!ids.has(e.id) && e.role==='line' && !e.hidden && e.opacity!==0 && (e.board||'main')===board);
  const expected={from,to,tolerance};
  if(lines.length!==1 || lines[0].points.length<2) return {kind:'segment',pass:false,actual:lines.length,expected,message:'Draw one continuous line. Found '+lines.length+'.'};
  const points=localPoints(lines[0],doc);
  const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b);
  const dx=to[0]-from[0],dy=to[1]-from[1];
  let deviation=0;
  for(const [x,y] of points){
    const t=Math.max(0,Math.min(1,((x-from[0])*dx+(y-from[1])*dy)/(dx*dx+dy*dy)));
    deviation=Math.max(deviation,distance([x,y],[from[0]+t*dx,from[1]+t*dy]));
  }
  const startGap=distance(points[0],from),endGap=distance(points.at(-1),to);
  const pass=Math.max(deviation,startGap,endGap)<=tolerance;
  const actual={...lineFacts(points),deviation:Math.round(deviation),startGap:Math.round(startGap),endGap:Math.round(endGap)};
  const message=startGap>tolerance?'Move the start closer to ['+from.join(', ')+'].':
    endGap>tolerance?'Finish closer to ['+to.join(', ')+'].':deviation>tolerance?'Keep the stroke straighter between its endpoints.':'One straight line connects the two targets.';
  return {kind:'segment',pass,actual,expected,message};
}
