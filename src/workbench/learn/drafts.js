/** Drafts stay in this browser, outside publishable Assets and the provider context. */
const STORE = 'drafts';
let db;
async function store(mode, action) {
  db ||= new Promise((resolve,reject)=>{
    const open=indexedDB.open('artmost-learning',1);
    open.onupgradeneeded=()=>open.result.createObjectStore(STORE,{keyPath:'id'});
    open.onsuccess=()=>resolve(open.result);
    open.onerror=()=>reject(open.error);
  });
  const conn=await db;
  return new Promise((resolve,reject)=>{
    const tx=conn.transaction(STORE,mode), request=action(tx.objectStore(STORE));
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=tx.onerror=()=>reject(tx.error || request.error);
  });
}
export const saveDraft=(program,local)=>store('readwrite',s=>s.put({id:program.id,program,local,updated:Date.now()}));
export const dropDraft=id=>store('readwrite',s=>s.delete(id));
export const readDrafts=()=>store('readonly',s=>s.getAll()).then(rows=>rows.sort((a,b)=>b.updated-a.updated));
