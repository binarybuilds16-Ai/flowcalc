// One immutable event per completed calculation. Vertical appends link to the
// previous event; edits and imported tapes start a new, independent snapshot.
const journal=(()=>{
 const native=!!window.Android?.historyPut
 const hosted=!native&&location.protocol!=='file:'&&window.isSecureContext&&!!document.querySelector('meta[name=flow-history-service]')
 const status=el('historyStatus')
 const titles=Object.fromEntries(toolModes.map(([id,title])=>[id,title]))
 titles.exchange='Converter'
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 let epoch=read('journalEpoch','initial'),last=read('journalClock',0)
 let token=read('journalKey','')
 if(hosted&&!token){token=random()+random();if(!save('journalKey',token))token=''}
 const remote=hosted&&!!token
 let synced=read('backedUp',false)
 const setStatus=s=>{status.textContent=s}
 setStatus(native?'Private Android database':remote?'Saved locally · Server backup enabled':'Saved on this device')
 el('recover').hidden=!remote
 let opening
 function database(){
  return opening??=new Promise((resolve,reject)=>{
   const request=indexedDB.open('flow-journal',1)
   request.onupgradeneeded=()=>{
    const db=request.result
    db.createObjectStore('events',{keyPath:'id'})
    db.createObjectStore('pending',{keyPath:'id'})
   }
   request.onerror=()=>reject(request.error)
   request.onsuccess=()=>resolve(request.result)
  })
 }
 async function transaction(names,action){
  const db=await database()
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(names,'readwrite')
   tx.oncomplete=()=>resolve()
   tx.onabort=()=>reject(tx.error)
   action(...names.map(name=>tx.objectStore(name)))
  })
 }
 async function readPage(before='z',one=false,pending=false){
  if(native){
   const data=JSON.parse(Android.historyRead(before,!one))
   if(!data)throw Error('Database unavailable')
   return data
  }
  const db=await database()
  return new Promise((resolve,reject)=>{
   const name=pending?'pending':'events'
   const store=db.transaction(name).objectStore(name)
   const req=store.openCursor(one?IDBKeyRange.only(before):IDBKeyRange.upperBound(before,true),pending?'next':'prev')
   const result=[]
   req.onsuccess=()=>{
    const c=req.result
    if(!c||result.length===25)return resolve(result)
    result.push(c.value);c.continue()
   }
   req.onerror=()=>reject(req.error)
  })
 }
 let queue=Promise.resolve(),syncing=false,again=false
 function enqueue(work){
  queue=queue.then(work).catch(()=>{
   setStatus('History storage unavailable')
   notify('Could not save history on this device')
  })
  return queue
 }
 async function service(method,batch,before='z'){
  const response=await fetch('/api/history?before='+encodeURIComponent(before),{
   method,cache:'no-store',headers:{'X-Flow-History':token,'Content-Type':'application/json'},
   body:batch?JSON.stringify(batch):undefined,signal:AbortSignal.timeout(10000)
  })
  if(!response.ok)throw Error('History service unavailable')
  return response.json()
 }
 async function sync(){
  if(!remote)return
  if(syncing){again=true;return}
  syncing=true
  try{
   if(read('clearPending',false)){
    await service('DELETE')
    save('clearPending',false);synced=false;save('backedUp',false)
   }
   while(true){
    const batch=await readPage('z',false,true)
    if(!batch.length)break
    // Keep large edits below the service's 4 MiB request limit.
    if(batch.some(event=>event.rows?.length>1000)){
     const encoder=new TextEncoder()
     let bytes=2
     for(let i=0;i<batch.length;i++){
      bytes+=encoder.encode(JSON.stringify(batch[i])).length+1
      if(i&&bytes>4*1024*1024){batch.length=i;break}
     }
    }
    const sent=await service('POST',batch)
    if(sent.accepted!==batch.length)throw Error()
    if(!synced){synced=true;save('backedUp',true)}
    await transaction(['pending'],store=>batch.forEach(event=>store.delete(event.id)))
   }
   setStatus(synced?'Saved locally and backed up on this server':'Local history · Server backup enabled')
  }catch{setStatus('Local history · Server unavailable, retry pending')}
  finally{syncing=false;if(again){again=false;sync()}}
 }
 addEventListener('online',sync)
 if(remote){setTimeout(sync,250);setInterval(()=>{if(!document.hidden)sync()},60000)}
 function add(mode,label,result,extra={}){
  const date=Date.now()
  last=Math.max(Number(last)+1,date)
  save('journalClock',last)
  const event={mode,label,result:String(result),date,id:last+'-'+random(),...extra}
  if(native){
   if(!Android.historyPut(JSON.stringify(event))){notify('History could not be saved');return null}
  }else{
   // Synchronous handoff covers reloads before IndexedDB commits.
   const key='fc-inflight-'+event.id
   save(key.slice(3),event)
   writeLocal(key,event)
  }
  return event.id
 }
 function writeLocal(key,event){
  enqueue(async()=>{
   await transaction(['events','pending'],(events,pending)=>{
    events.put(event)
    if(remote)pending.put(event)
   })
   try{localStorage.removeItem(key)}catch{}
   sync()
  })
 }
 if(!native){
  try{
   for(const key of Object.keys(localStorage).filter(k=>k.startsWith('fc-inflight-')).sort()){
    const event=read(key.slice(3),null)
    if(event?.id===key.slice('fc-inflight-'.length))writeLocal(key,event)
   }
  }catch{setStatus('Temporary storage only')}
 }
 function recordTape(previous,next,append){
  if(!next.rows.length||next.sample)return
  const row=next.rows.at(-1)
  const link=append&&previous?.epoch===epoch&&previous.head&&next.rows.length%128!==0
  const label=(next.rows.length>1?format(values.at(-2))+' ':'')+row[0]+' '+pretty(row[1])
  next.head=add('vertical',label.trim(),format(values.at(-1)),link?{parent:previous.head,row}:{rows:next.rows.slice()})
  next.epoch=epoch;delete next.archived
 }
 async function reopen(item){
  try{
   if(item.mode==='vertical'){
    const tail=[]
    let cursor=item
    const visited=new Set()
    while(cursor.parent){
     if(visited.has(cursor.parent))throw Error()
     visited.add(cursor.parent)
     tail.push(cursor.row)
     ;[cursor]=await readPage(cursor.parent,true)
     if(!cursor)throw Error()
    }
    const restored=restoreTape({...empty(),rows:cursor.rows.concat(tail.reverse()),head:item.id,epoch})
    switchMode(false)
    update(restored,false,true)
    el('tape').close()
    viewport.scrollTop=ledger.scrollHeight
   }else if(item.mode==='scientific'){
    sci=item.label;answer='';degrees=item.degrees;angle.textContent=degrees?'DEG':'RAD'
    switchMode(true);el('tape').close()
   }else if(item.mode==='memory'){
    const restored=BigInt(item.raw)
    if(save('memory34',item.raw)){memory=restored;draw();openBox('memory')}
   }else{
    restoreTool(item)
   }
  }catch{notify('This calculation could not be reopened')}
 }
 let generation=0
 function showRow(item){
  const b=btn('events','',()=>reopen(item))
  const meta=document.createElement('small'),label=document.createElement('span'),value=document.createElement('strong')
  meta.textContent=titles[item.mode]+' · '+new Date(item.date).toLocaleString()
  label.textContent=item.label;value.textContent=item.result
  b.append(meta,label,value)
 }
 async function list(before='z',version=++generation){
  if(before==='z')el('events').replaceChildren()
  await queue
  const mode=el('modeFilter').value,q=el('recentSearch').value.toLowerCase().replaceAll(',','').trim()
  try{
   let count=0
   while(version===generation){
    const page=await readPage(before)
    if(version!==generation)return
    for(const item of page){
     before=item.id
     if(mode&&mode!==item.mode)continue
     if(![titles[item.mode],item.label,item.result].join(' ').toLowerCase().replaceAll(',','').includes(q))continue
     showRow(item)
     if(++count===25){
      const more=btn('events','Show more',()=>{more.remove();list(before,version)})
      return
     }
    }
    if(page.length<25)break
   }
   if(!el('events').childElementCount)el('events').textContent=mode||q?'No matches':'Your completed calculations will appear here.'
  }catch{setStatus('Unable to read history')}
 }
 for(const [id,title] of Object.entries(titles))el('modeFilter').add(new Option(title,id))
 el('recentSearch').oninput=el('modeFilter').onchange=()=>list()
 function tab(named){
  el('namedPanel').hidden=!named;el('recentPanel').hidden=named
  el('recentTab').setAttribute('aria-pressed',String(!named))
  el('namedTab').setAttribute('aria-pressed',String(named))
  if(!named)list()
 }
 el('namedTab').onclick=()=>tab(true)
 el('recentTab').onclick=()=>tab(false)
 el('recover').onclick=async()=>{
  if(syncing||read('clearPending',false)){sync();return notify('Please wait for sync')}
  el('recover').disabled=true
  try{
   let before='z',n=0
   while(true){
    const {events}=await service('GET',null,before)
    await transaction(['events'],store=>events.forEach(event=>store.put(event)))
    n+=events.length
    if(events.length<25)break
    before=events.at(-1).id
   }
   await list()
   notify(n+' records checked')
  }catch{notify('Backup unavailable')}
  finally{el('recover').disabled=false}
 }
 el('clearRecent').onclick=async()=>{
  if(el('recover').disabled||!confirm('Clear all recent calculations and their backup? Your open calculation and named tapes will stay.'))return
  try{
   await queue
   if(native){if(!Android.historyClear())throw Error()}
   else await transaction(['events','pending'],(a,b)=>{a.clear();b.clear()})
   for(const key of Object.keys(localStorage))if(key.startsWith('fc-inflight-'))localStorage.removeItem(key)
   epoch=random();save('journalEpoch',epoch)
   delete state.head;state.archived=true;persist()
   if(remote){save('clearPending',true);sync()}
   list()
  }catch{notify('Could not clear recent history')}
 }
 function open(){
  el('modeFilter').value=el('recentSearch').value=''
  tab(false)
  if(remote)sync()
 }
 if(state.rows.length&&!state.head&&!state.sample&&!state.archived){recordTape(null,state,false);persist()}
 return {add,recordTape,open,tab}
})()

// Record a valid, settled preview, never each keystroke or background rate tick.
let pendingTool=null,previewTimer,lastToolRecord=''
function toolSnapshot(mode){
 const inputs=fields(mode==='exchange'?'conversion':mode).map(field=>field.value.trim())
 const [a,b,c,d,e]=inputs
 const out=mode==='exchange'?el('converted'):el(mode).querySelector('output')
 if(!out)return
 const result=out.textContent
 if(mode==='exchange'){
  if(!result||result==='—'||result==='Check number')return
 }else if(mode==='ink'){
  if(!result.startsWith('= '))return
 }else if(mode!=='measure'&&out.dataset.valid!=='true')return
 const labels={
  fractions:a+'/'+b+' '+c+' '+d+'/'+e,linear:a+'x + ('+b+') = '+c,
  base:a+' · base '+b+' → '+c,graph:a+' · x = '+b,ink:a,
  exchange:b+' '+c+' → '+d+(a==='Currency'?' · '+el('asof').textContent:''),
  gold:a+' g · '+b+'K · '+c+' '+d+'/g',
  measure:b+' mm',tax:a+' · '+c+' '+b+'%',change:a+' → '+b,
  unitPrice:a+' / '+b+' vs '+c+' / '+d,discount:a+' · '+b+'% off · '+c+'% tax',
  split:a+' · '+b+'% tip · '+c+' people'
 }
 return {mode,label:labels[mode],result,inputs}
}
function captureTool(mode,manual=false){
 if(mode==='graph')plot()
 const item=toolSnapshot(mode)
 if(!item){if(manual)notify('Enter a valid calculation first');return}
 const signature=JSON.stringify(item)
 if(lastToolRecord!==signature){
  if(!journal.add(mode,item.label,item.result,{inputs:item.inputs,degrees}))return false
  lastToolRecord=signature
 }
 if(manual)notify('Added to Recent')
 return true
}
function finishTool(){
 clearTimeout(previewTimer)
 if(pendingTool)captureTool(pendingTool)
 pendingTool=null
}
addEventListener('quotesReady',()=>{if(['gold','exchange'].includes(pendingTool))stageTool(pendingTool)})
function stageTool(mode){
 if(mode==='ink'||mode==='measure'&&!el('distance').valueAsNumber)return
 if(pendingTool&&pendingTool!==mode)finishTool()
 pendingTool=mode
 clearTimeout(previewTimer)
 previewTimer=setTimeout(()=>{
  if(captureTool(mode))pendingTool=null
 },650)
}
const currentTool=()=>el('tool').querySelector(':scope > div:not([hidden]):not(#toast)')?.id
document.addEventListener('input',event=>{
 const parent=event.target.closest('#conversion')?'exchange':event.target.closest('#tool > div')?.id
 if(parent)stageTool(parent)
})
el('spot').addEventListener('click',()=>stageTool('gold'))
el('swap').addEventListener('click',()=>stageTool('exchange'))
el('tool').addEventListener('close',()=>{finishTool();lastToolRecord=''})
document.querySelectorAll('nav button').forEach(button=>button.addEventListener('click',finishTool))
el('recordTool').onclick=()=>captureTool(currentTool(),true)
el('copyTool').onclick=async()=>{
 const current=toolSnapshot(currentTool())
 if(!current)return notify('Enter a valid calculation first')
 try{
  if(window.Android?.copy)Android.copy(current.result)
  else await navigator.clipboard.writeText(current.result)
  notify('Result copied')
 }catch{notify('Clipboard unavailable')}
}
addEventListener('pagehide',finishTool)
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishTool()})
function restoreTool(item){
 const mode=item.mode
 const title=toolModes.find(o=>o[0]===mode)[1]
 openTool(mode,title,mode==='exchange'?item.inputs[0]:undefined)
 const controls=fields(mode)
 if(mode==='gold'){
  el('goldCode').value=item.inputs[3]
  el('manual').click()
 }
 controls.forEach((node,i)=>{if(item.inputs[i]!==undefined)node.value=item.inputs[i]})
 if(mode==='ink'){
  resetInk()
  degrees=item.degrees;angle.textContent=degrees?'DEG':'RAD';inkResult.textContent=item.result
 }else if(mode==='measure'){
  ruler()
  updateDistance()
 }else if(mode==='exchange'){
  el('amount').oninput()
  if(item.inputs[0]==='Currency')notify('Recalculated with available rates')
 }else if(mode==='graph'){
  cx=cy=0;zoom=1;plot()
 }else{
  if(mode==='gold')el('goldRate').oninput()
  el(mode).oninput()
 }
}
function updateDistance(){
 const bar=el('ruler'),slider=el('distance')
 const px=Number(calibration.value)/53.98
 if(bar.clientWidth)slider.max=Math.floor(bar.clientWidth/px*2)/2
 const mm=Number(slider.value)
 bar.style.setProperty('--mark',mm*px+'px')
 el('lengthReading').textContent=mm+' mm · '+(mm/10).toFixed(2)+' cm · '+(mm/25.4).toFixed(3)+' in'
}
el('distance').oninput=updateDistance
calibration.addEventListener('input',updateDistance)
new ResizeObserver(updateDistance).observe(el('ruler'))
updateDistance()
