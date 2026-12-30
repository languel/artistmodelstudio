import { h } from './ui.js';
import { currentEngine, ENGINE_NAMES, setEngine, useModel } from './modelStore.js';

// Task and Tutor share the Assistant's model choice. An account's real list takes precedence.
export function modelChooser(app) {
  const name = h('div',{class:'learn-sub'});
  const message=h('div',{class:'learn-copy learn-warning',role:'status'});
  const models=h('select',{class:'wb-select','aria-label':'Available models'});
  const engines=h('select',{class:'wb-select','aria-label':'Assistant engine'},Object.entries(ENGINE_NAMES).map(([id,text])=>h('option',{value:id},text)));
  const settings=h('button',{type:'button',class:'wb-btn learn-link',title:'Connect a provider or manage favorites',onclick:()=>{
    app.docks.open('settings'); requestAnimationFrame(()=>app.modelSection?.scrollIntoView({block:'start'}));
  }},'Model settings');
  const root=h('div',{class:'wb-model-choice','data-agent-private':''},h('div',{class:'learn-row'},engines,settings),models,name,message);
  let request=0;
  function lock() {
    engines.disabled=models.disabled=settings.disabled=!!app.tasks?.controller;
  }
  async function refresh(){
    const version=++request, engine=engines.value=currentEngine();
    const artist=app.artists.get(engine), chosen=artist?.getModel?.();
    models.hidden=true;
    message.textContent='';
    name.textContent=engine==='agent'?'Connected agent via MCP':chosen||'';
    try {
      const list=artist?.fetchModels ? await artist.fetchModels() :
        artist?.fetchAvailableModels ? (await artist.fetchAvailableModels()).map(id=>({id,name:id})) : [];
      if (request!==version || currentEngine()!==engine) return;
      if(!list.length){
        if(engine==='pratt')message.textContent='No chat models returned. Check your Pratt key in Model settings.';
        return;
      }
      const priority=engine==='pratt' ? ['pratt-kimi','pratt-amazon','pratt-glm','pratt-glm-flash','pratt-inkling','pratt-qwen'] : [];
      const rank=m=>priority.includes(m.id)?priority.indexOf(m.id):priority.length;
      const ordered=[...list].sort((a,b)=>rank(a)-rank(b));
      models.replaceChildren(h('option',{value:'',disabled:true},'Choose model'),...ordered.map(m=>h('option',{value:m.id,title:m.id},m.name||m.id)));
      const have=list.some(m=>m.id===chosen);
      models.value=have ? chosen : '';
      models.title=chosen||'Choose model';
      models.hidden=false;
      name.textContent='';
      if(!have) message.textContent=engine==='pratt'?'Choose a model available on this Pratt account.':'Choose an available model.';
    } catch(e) {
      if(request===version)message.textContent=engine==='pratt'?'Check your key in Model settings. '+e.message:e.message;
    }
  }
  engines.onchange=()=>setEngine(engines.value);
  models.onchange=()=>{if(models.value)useModel(app,currentEngine(),models.value);};
  window.addEventListener('ams-model',refresh);
  app.on('task',lock);
  lock(); refresh();
  return root;
}
