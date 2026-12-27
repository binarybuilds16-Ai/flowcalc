const el=id=>document.getElementById(id)
const paths={
 people:'M14 21v-2a6 5 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a3 3 0 0 1 0 6M17 14q5 1 5 6',
 tag:'M3 3h9l10 10-9 9L3 12ZM8 8h.3',
 expand:'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
 collapse:'M21 3l-7 7m0-6v6h6M3 21l7-7m-6 0h6v6', 
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
 redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
 tape:'M4 4h16M4 10h16M4 16h10M4 22h10M19 15v7m-3-3.5h6',
 calc:'M6 2H18Q20 2 20 4V20Q20 22 18 22H6Q4 22 4 20V4Q4 2 6 2ZM8 7H16M8 11H8.1M12 11H12.1M16 11H16.1M8 15H8.1M12 15H12.1M16 15V19M8 19H8.1M12 19H12.1',
 grid:'M3 3H21V21H3ZM3 10H21M11 10V21',
 swap:'M3 7H21L16 2M21 17H3L8 22',
 palette:'M21 11C21 4 14 1 8 4S0 15 6 19Q9 22 13 21C17 20 11 15 16 15Q21 16 21 11ZM7 12h.4M10 8h.4M15 8h.4M17 11h.4',
 settings:'M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 down:'M5 9L12 16L19 9',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
 keyboard:'M2 5H22V19H2ZM6 9h.2M10 9h.2M14 9h.2M18 9h.2M6 12h.2M10 12h.2M14 12h.2M18 12h.2M8 15h8',
 back:'M9 4H22V20H9L2 12ZM12 9L18 15M18 9L12 15',
 reload:'M20 10A8 8 0 1 0 20 15M20 4V10H14'
}
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[k]?'<path d="'+paths[k]+'"/>':'<use href="#'+k+'"/>')+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
function btn(parent,label,action){
 const b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=action;el(parent).append(b);return b
}
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('fc-'+k))??d}catch{return d}}
function save(k,v){
 try{localStorage.setItem('fc-'+k,JSON.stringify(v));return true}
 catch{notify('Not saved. Check available storage.');return false}
}
function openBox(id){if(id==='modes')markMode();document.querySelector('dialog[open]')?.close();el(id).showModal()}
document.querySelectorAll('dialog').forEach(d=>{
 const close=btn(d.id,'×',()=>d.close());close.className='close';close.setAttribute('aria-label','Close')
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
})
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 if(b.dataset.view==='convert')initConverters()
 if(b.dataset.view==='sheet')initSheet()
 document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==b.dataset.view)
 document.querySelector('nav .active').classList.remove('active');b.classList.add('active')
})
// The compact and full views share one live calculator.
function setWorkspace(expanded){
 if(!expanded){
  document.querySelector('[data-view="calc"]').click()
  if(scientific)switchMode(false)
 }
 document.body.classList.toggle('focused',!expanded)
 el(expanded?'collapse':'expand').focus({preventScroll:true})
 window.scrollTo(0,0)
}
el('expand').onclick=()=>setWorkspace(true)
el('collapse').onclick=()=>setWorkspace(false)
let timer
function notify(s){
 const toast=el('toast');(document.querySelector('dialog[open]')||document.body).append(toast)
 clearTimeout(timer);toast.textContent=s;timer=setTimeout(()=>toast.textContent='',2300)
}
const themes={
 Glass:['#abc9f2','#f3f7ff','#3478f5','#162642'],
 Porcelain:['#d3dae6','#fafafa','#ea7908','#22283b'],
 Graphite:['#151826','#444c60','#f59520','#fafaff',true],
 Midnight:['#030818','#182758','#398bff','#f7faff',true],
 Lilac:['#d6b6ff','#fff2ff','#9457de','#381546'],
 Citrus:['#d6d4ba','#fffeef','#87800b','#313024'],
 Retro:['#9dcac5','#fff2db','#db5539','#233537'],
 AMOLED:['#000000','#000000','#a887ff','#ffffff',true]
}
let theme=read('theme','Glass')
if(typeof theme!=='string'||!Object.hasOwn(themes,theme))theme='Glass'
function applyTheme(name){
 el("activeTheme").textContent=name
 if(theme!==name)save('theme',name)
 theme=name
 const [deep,pale,a,ink,dark]=themes[name]
 const vars={ink,soft:dark?'#d1d5e2':'#455673',accent:a,tone:name==='Glass'?'#2665e5':dark?a:'color-mix(in srgb,'+a+',black 20%)',glass:name==='Glass'?'#ffffff52':dark?deep+'bb':pale+'aa',panel:dark?(name==='AMOLED'?'#111':deep):pale,button:dark?'#ffffff15':'#ffffff87',edge:dark?'#ffffff27':'#ffffffbf',op:a+'30',round:name==='Retro'?'10px':['Citrus','Lilac'].includes(name)?'48px':'22px'}
 for(const [key,v] of Object.entries(vars))document.documentElement.style.setProperty('--'+key,v)
 document.querySelectorAll('#choices button').forEach(b=>b.classList.toggle('chosen',b.dataset.theme===name))
 document.body.dataset.theme=name
 paint()
}
for(const [name,[deep,pale,accent,ink]] of Object.entries(themes)){
 const b=btn('choices',name,()=>{applyTheme(name);el('themes').close()})
 b.dataset.theme=name;b.style.background='linear-gradient(135deg,'+pale+','+deep+')';b.style.color=ink
 b.insertAdjacentHTML('afterbegin','<b>12<span style="color:'+accent+'"> +</span></b>')
}
function paint(){
 const [deep,pale]=themes[theme]
 el('silk').style.setProperty('--sky','linear-gradient(135deg,'+deep+','+pale+','+deep+')')
}
applyTheme(theme)
function parse(s){
 if(!/^-?\d{1,39}(\.\d{0,34})?$/.test(s))throw Error('Use up to 39 whole and 34 fractional digits')
 const [a,b='']=s.replace('-','').split('.')
 return BigInt(a+b.padEnd(34,'0'))*(s.startsWith('-')?-1n:1n)
}
const grouped=new Intl.NumberFormat('en-US')
function format(n,group=true){
 let a=n<0n?-n:n
 const f=String(a%scale).padStart(34,'0').replace(/0+$/,'')
 return (n<0n?'-':'')+(group?grouped.format(a/scale):String(a/scale))+(f?'.'+f:'')
}
const scale=10n**34n,maxResult=10n**72n
// Signed nearest rounding, with ties going to the even quotient.
function roundEven(a,b){
 if(!b)throw Error('Cannot divide by zero')
 const sign=(a<0n)!==(b<0n)?-1n:1n
 if(a<0n)a=-a
 if(b<0n)b=-b
 const q=a/b,r=2n*(a%b)
 return sign*(q+(r>b||r===b&&q%2n===1n?1n:0n))
}
let places=read('places',10),memory=0n
if(!Number.isInteger(places)||places<0||places>10)places=10
try{
 const stored=read('memory34',null)
 memory=stored===null?BigInt(read('memory','0'))*10n**22n:BigInt(stored)
}catch{notify('Invalid memory register reset')}
const empty=()=>({rows:[],draft:'',op:'',done:false})
let evaluatedRows,values=[],checkpoint,baseLength=0
function restoreTape(tape){
 check(Array.isArray(tape?.rows)&&typeof tape.draft==='string'&&['','+','−','×','÷'].includes(tape.op),'Invalid calculation')
 check(tape.rows.every((row,i)=>Array.isArray(row)&&typeof row[1]==='string'&&(i?['+','−','×','÷'].includes(row[0]):row[0]==='')),'Invalid entry')
 if(tape.draft&&tape.draft!=='-')parse(tape.draft.replace(/%$/,''))
 values=evaluate(tape.rows)
 evaluatedRows=tape.rows
 return tape
}
let state=empty()
try{
 const base=read('state',state),tail=read('tail',null)
 checkpoint=base.checkpoint
 baseLength=base.rows?.length
 if(checkpoint&&tail?.checkpoint===checkpoint&&Array.isArray(tail.rows)){
  try{state=restoreTape({...tail,rows:base.rows.concat(tail.rows)})}
  catch{state=restoreTape(base);notify('Could not restore the latest changes')}
 }else state=restoreTape(base)
}
catch{
 save('damaged-state',read('state',null))
 notify('Could not restore the last calculation')
}
let past=[],future=[],scientific=false,sci='',answer='',degrees=true,editing=null
function operandValue(v,op,raw){
 let n=parse(raw.replace(/%$/,''))
 return raw.endsWith('%')?roundEven((op==='+'||op==='−'?v:scale)*n,100n*scale):n
}
function step(v,[op,raw]){
 const n=operandValue(v,op,raw)
 if(op==='÷'&&!n)throw Error('Cannot divide by zero')
 v=op==='+'?v+n:op==='−'?v-n:op==='×'?roundEven(v*n,scale):op==='÷'?roundEven(v*scale,n):n
 if(v>maxResult||v< -maxResult)throw Error('Result too large')
 return v
}
function evaluate(rows){
 let v=0n
 return rows.map(row=>v=step(v,row))
}
function display(v){
 const step=10n**BigInt(34-places)
 return format(roundEven(v,step)*step)
}
function pretty(s){
 return s.replace(/^-?\d+/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,',')).replace('-','−')
}
const viewport=el('viewport'),ledger=el('ledger')
let renderedLength=0,renderedRows,renderedPlaces,rowHeight=42,startIndex=-1
function visible(force=false){
 const rows=state.rows
 if(!rows.length)return
 const start=Math.max(0,Math.floor(viewport.scrollTop/rowHeight)-2)
 if(!force&&start===startIndex)return
 startIndex=start
 const frag=document.createDocumentFragment()
 const end=Math.min(rows.length,start+Math.ceil(viewport.clientHeight/rowHeight)+5)
 for(let i=start;i<end;i++){
  const [op,s]=rows[i]
  const b=document.createElement('button')
  b.className='line'+(i===rows.length-1?' last':'')
  b.style.top=i*rowHeight+'px'
  b.title='Edit entry '+(i+1)
  for(const [tag,value] of [['small',String(i+1).padStart(2,'0')],['b',op],['span',pretty(s)],['strong',display(values[i])]]){
   const node=document.createElement(tag);node.textContent=value;b.append(node)
  }
  b.onclick=()=>editNumber(i,s)
  frag.append(b)
 }
 ledger.replaceChildren(frag)
}
function renderTape(resize=false){
 const rows=state.rows
 if(!resize&&renderedRows===rows&&renderedLength===rows.length&&renderedPlaces===places)return
 const goEnd=!renderedRows||rows.length>renderedLength||resize
 renderedLength=rows.length;renderedRows=rows;renderedPlaces=places
 el('count').textContent=(state.sample?'Example · ':'')+rows.length+(rows.length===1?' entry':' entries')
 if(!rows.length){
  ledger.className='blank';ledger.style.height='100%';ledger.innerHTML='<div><svg width="72" height="66" viewBox="0 0 72 66" aria-hidden="true"><rect x="21" y="9" width="39" height="49" rx="9" fill="var(--op)" transform="rotate(14 40 34)"/><g transform="rotate(-9 32 34)"><rect x="12" y="7" width="40" height="50" rx="9" fill="var(--panel)" stroke="var(--tone)" stroke-opacity=".35"/><path d="M22 20h19M22 28h15M22 36h9" stroke="var(--tone)" stroke-width="3" stroke-linecap="round" opacity=".6"/></g><circle cx="51" cy="47" r="12" fill="url(#blueF)"/><path d="M46 47h10m-5-5v10" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>Type a number and tap <b>Add/=</b> to begin</div>'
  return
 }
 const wasEmpty=ledger.className==='blank'
 ledger.className=''
 // CSS --h may be a clamp() expression. Measure its resolved pixel height.
 if(resize||wasEmpty||!ledger.firstElementChild){
  const probe=document.createElement('div')
  probe.style.cssText='position:absolute;height:var(--h);visibility:hidden'
  ledger.append(probe)
  rowHeight=probe.getBoundingClientRect().height||42
  probe.remove()
 }
 ledger.style.height=rows.length*rowHeight+'px'
 if(goEnd)viewport.scrollTop=rows.length*rowHeight
 visible(true)
}
viewport.onscroll=()=>visible()
new ResizeObserver(()=>{if(!scientific&&!el('calc').hidden)renderTape(true)}).observe(viewport)
// Large sessions use a full checkpoint plus a small, synchronous tail.
// A generation ID prevents replay against another session after an interrupted save.
function persist(replace=false){
 if(state.sample){
  checkpoint=null
  try{localStorage.removeItem('fc-state');localStorage.removeItem('fc-tail')}catch{}
  return
 }
 const {rows,...meta}=state
 if(!replace&&checkpoint&&rows.length>=baseLength&&rows.length-baseLength<512){
  save('tail',{...meta,checkpoint,rows:rows.slice(baseLength)})
  return
 }
 checkpoint=null
 const id=rows.length>=128?crypto.getRandomValues(new Uint32Array(4)).join('-'):null
 if(save('state',{...meta,rows,checkpoint:id})){
  checkpoint=id;baseLength=rows.length
  try{localStorage.removeItem('fc-tail')}catch{}
 }
}
let ledgerFrame,shownValue,shownPrecision,shownTotal,shownMemory
function draw(){
 if(evaluatedRows!==state.rows){
  values=evaluate(state.rows)
  evaluatedRows=state.rows
 }
 const value=values.at(-1)??0n
 if(shownValue!==value||shownPrecision!==places){
  shownValue=value;shownPrecision=places;shownTotal=display(value)
 }
 let total=shownTotal
 if(scientific){
  total='0'
  if(sci)try{total=solve(sci)}catch{total='…'}
 }
 const out=el('result')
 if(out.textContent!==total){

  out.textContent=total;out.style.fontSize=total.length>8?'clamp(28px,5vw,40px)':''
 }
 if(scientific||el('expr').textContent!=='Running total')el('expr').textContent=scientific?sci:'Running total'
 if(!scientific){
  if(!ledgerFrame&&(renderedRows!==state.rows||renderedLength!==state.rows.length||renderedPlaces!==places))ledgerFrame=requestAnimationFrame(()=>{
   ledgerFrame=0
   if(!scientific)renderTape()
  })
  const pending=state.rows.length?state.op||'+':''
  if(el('pending').textContent!==pending)el('pending').textContent=pending
  el('operand').textContent=pretty(state.draft)||'0'
  const preview=el('preview')
  preview.textContent=''
  if(state.draft&&state.draft!=='-'&&state.rows.length){
   try{preview.textContent='→ '+display(step(values.at(-1),[state.op||'+',state.draft]))}
   catch(error){preview.textContent=error.message}
  }
  if(state.draft.length>10)requestAnimationFrame(()=>el('operand').scrollLeft=10000)
  for(const op of ['+','−','×','÷'])buttons[op].classList.toggle('selected',state.op===op)
 }
 el('undo').disabled=!past.length
 el('redo').disabled=!future.length
 if(shownMemory!==memory){shownMemory=memory;el('register').textContent=format(memory)}
}
// Consecutive undo points share an append-only prefix. Branch on undo,
// edit or reopen, so a new append can never overwrite an earlier result.
function snapshot(){return {data:state,length:state.rows.length}}
function update(next,append=false,reopening=false){
 const before=snapshot()
 const committed=!!append||state.rows!==next.rows
 if(append){
  const total=step(values.at(-1)??0n,append)
  next.rows.push(append)
  values.push(total)
 }else if(evaluatedRows!==next.rows){
  values=evaluate(next.rows)
  evaluatedRows=next.rows
 }
 past.push(before);if(past.length>100)past.shift()
 if(committed&&!reopening&&next.rows.length)journal.recordTape(state,next,!!append)
 future=[];state=next
 persist(committed&&!append)
 draw()
}
function undoStep(direction){
 const [stack,other]=direction<0?[past,future]:[future,past]
 if(!stack.length)return notify('No more changes')
 other.push(snapshot())
 const {data,length}=stack.pop()
 state={...data,rows:data.rows.slice(0,length)}
 persist(true);draw()
 if(el('tape').open)renderRows()
}
function press(k){
 try{
  if(scientific)return scienceKey(k)
  if(k==='AC')return update(empty())
  const n=state.sample&&/^[0-9.±]$/.test(k)?empty():{...state}
  let append=false
  n.sample=false
  if('+−×÷='.includes(k)){
   if(n.draft){
    append=[n.rows.length?n.op||'+':'',n.draft]
    n.draft=''
   }else if(k==='=')return
   if(!append&&!n.rows.length){if(k==='−')n.draft='-';else return}
   n.op=(append||n.rows.length)&&k!=='='?k:''
  }else if(k==='⌫'){
   if(n.draft)n.draft=n.draft.slice(0,-1)
   else if(n.op)n.op=''
   else return
  }else if(k==='±'){
   n.draft=n.draft.startsWith('-')?n.draft.slice(1):'-'+n.draft
  }else if(k==='%'){
   if(!n.draft||n.draft==='-')return notify('Enter a percentage first')
   n.draft=n.draft.endsWith('%')?n.draft.slice(0,-1):n.draft+'%'
  }else{
   if(n.draft.endsWith('%')||k==='.'&&n.draft.includes('.'))return
   if(k==='.'&&['','-'].includes(n.draft))n.draft+='0'
   n.draft=(n.draft+k).replace(/^(-?)0(?=\d)/,'$1')
   parse(n.draft)
  }
  update(n,append)
 }catch(e){notify(e.message)}
}
function startTape(){
 if(scientific)switchMode(false)
 update(empty());el('tape').close()
}
let tapeLimit=25, historyItems
el('tape').addEventListener('close',()=>{historyItems=null})
el('sortTape').onchange=()=>{save('sortTape',el('sortTape').value);el('findTape').oninput()}
el('findTape').oninput=()=>{
 tapeLimit=25;el('saved').scrollTop=0
 renderRows()
}
el('sortTape').value=read('sortTape','Newest')
function loadHistory(){
 const raw=read('saved',[])
 const valid=Array.isArray(raw)?raw.filter(item=>{
  try{
   if(typeof item?.name!=='string'||!Array.isArray(item.state?.rows))return false
   savedTotal(item)
   return true
  }catch{return false}
 }):[]
 if(!Array.isArray(raw)||valid.length!==raw.length){
  save('damaged-history',raw)
  notify('Some saved calculations could not be read')
 }
 return valid
}
function renderRows(){
 el('summary').textContent='Vertical · '+values.length+(values.length===1?' entry':' entries')+' · Total '+display(values.at(-1)??0n)
 const box=el('saved')
 box.replaceChildren()
 const tapes=historyItems??=loadHistory()
 if(!tapes.length)box.textContent='Save this tape to reopen it later.'
 const query=el('findTape').value.trim().toLowerCase()
 const filtered=tapes.filter(t=>t.name.toLowerCase().includes(query)||display(savedTotal(t)).replaceAll(',','').includes(query.replaceAll(',','')))
 const sort=el('sortTape').value
 if(sort==='Oldest')filtered.reverse()
 if(sort==='Name')filtered.sort((a,b)=>a.name.localeCompare(b.name))
 filtered.sort((a,b)=>Number(!!b.pin)-Number(!!a.pin))
 if(tapes.length&&!filtered.length)box.textContent='No matching calculations'
 for(const item of filtered.slice(0,tapeLimit)){
  const row=document.createElement('div')
  row.className='row'
  const load=document.createElement('button')
  load.textContent=item.name
  const meta=document.createElement('small')
  meta.textContent=display(savedTotal(item))+' · '+item.state.rows.length+' entries · '+new Date(item.date).toLocaleDateString()
  load.append(meta)
  load.onclick=()=>{
   if(scientific)switchMode(false)
   try{update(restoreTape({...item.state,rows:item.state.rows.slice()}),false,true);el('tape').close()}
   catch{notify('This calculation is damaged')}
  }
  const del=document.createElement('button')
  del.textContent='×';del.setAttribute('aria-label','Delete '+item.name)
  del.onclick=()=>{
   if(!confirm('Delete “'+item.name+'” from this device?'))return
   storeHistory(tapes.filter(t=>t!==item))
  }
  const pin=document.createElement('button')
  pin.textContent=item.pin?'★':'☆'
  pin.setAttribute('aria-label',(item.pin?'Unpin ':'Pin ')+item.name)
  pin.onclick=()=>storeHistory(tapes.map(t=>t===item?{...t,pin:!t.pin}:t))
  row.append(load,pin,del);box.append(row)
 }
 if(filtered.length>tapeLimit)btn('saved','Show more',()=>{tapeLimit+=25;renderRows()})
}
function storeHistory(next){
 if(!save('saved',next))return false
 historyItems=next
 renderRows()
 return true
}
function savedTotal(item){
 return BigInt(item.total)*(item.precision===34?1n:10n**22n)
}
el('saveTape').onsubmit=e=>{
 e.preventDefault()
 const name=el('title').value.trim()
 if(!name)return notify('Enter a name')
 if(!values.length&&!state.draft)return notify('Enter a number first')
 const tapes=historyItems??=loadHistory()
 const item={name,precision:34,total:String(values.at(-1)??0n),date:Date.now(),state:{...state,rows:state.rows.slice(),sample:false}}
 el('findTape').value=''
 if(storeHistory([item,...tapes])){el('title').value='';journal.tab(true)}
}
function historyBox(){el('findTape').value='';tapeLimit=25;el('saved').scrollTop=0;renderRows();openBox('tape');journal.open()}
function editNumber(i,s){
 editing=i
 el('editOp').hidden=!i
 el('editOp').value=i?state.rows[i][0]:'+'
 el('removeRow').hidden=i===null
 el('entry').value=s;el('prompt').textContent=i===null?'Review voice draft':'Edit entry '+(i+1)
 openBox('editor');el('entry').select()
}
el('removeRow').onclick=()=>{
 const rows=state.rows.filter((_,i)=>i!==editing)
 if(rows.length)rows[0]=['',rows[0][1]]
 try{update({...state,rows,sample:false,op:rows.length?state.op:''});el('editor').close()}catch(e){notify(e.message)}
}
el('edit').onsubmit=e=>{
 e.preventDefault()
 try{
  let s=el('entry').value.trim();parse(s.replace(/%$/,''))
  const n=state.sample&&editing===null?empty():{...state,rows:state.rows.slice()}
  if(editing===null){n.draft=s;n.done=false}
  else n.rows[editing]=[editing?el('editOp').value:'',s]
  n.sample=false;update(n);el('editor').close()
 }catch(e){notify(e.message)}
}
function download(name,text){
 if(window.Android?.exportFile)return Android.exportFile(name,text)
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function exportTape(csv=false){
 if(!values.length)return notify('Enter a calculation first')
 if(csv){
  const lines=state.rows.map(([op,v],i)=>[i+1,op,v,format(values[i],false)].join(','))
  return download('FlowCalc.csv','Entry,Operation,Number,Subtotal\n'+lines.join('\n'))
 }
 download('FlowCalc.txt' ,state.rows.map(([op,v],i)=>op+' '+v+' = '+format(values[i],false)).join('\n'))
}
async function copyTotal(){
 try{
  const text=scientific?solve(sci):format(values.at(-1)??0n,false)
  if(window.Android?.copy)Android.copy(text)
  else await navigator.clipboard.writeText(text)
  notify('Copied')
 }
 catch{notify('Clipboard unavailable')}
}
function androidBack(){
 const modal=document.querySelector('dialog[open]')
 if(modal){modal.close();return true}
 if(!document.body.classList.contains('focused')){setWorkspace(false);return true}
 if(scientific){switchMode(false);return true}
 persist()
 return false
}
el('voice').onclick=()=>{
 if(window.Android?.speak)return Android.speak()
 try{
  const rec=new (window.SpeechRecognition||window.webkitSpeechRecognition)()
  rec.lang='en-US';rec.onstart=()=>notify('Listening for a number…')
  rec.onresult=e=>editNumber(null,e.results[0][0].transcript.replaceAll(',',''))
  rec.onerror=()=>notify('Voice input unavailable');rec.start()
 }catch{notify('Voice input requires a supported browser')}
}
// Convert scientific notation once at the memory boundary without locale formatting.
function scientificMemory(){
 const [mantissa,exponent]=solve(sci,null,true).toExponential(14).split('e')
 const digits=BigInt(mantissa.replace('.',''))
 const shift=Number(exponent)+20
 if(!digits)return 0n
 check(shift>=-14&&shift<=58,'Science result outside memory range')
 return shift<0?roundEven(digits,10n**BigInt(-shift)):digits*10n**BigInt(shift)
}
for(const k of ['MC','MR','M+','M−'])btn('memkeys',k,()=>{
 try{
  if(k==='MR')journal.add('memory','Recall',format(memory),{raw:String(memory)})
  if(k==='MR'&&scientific){
   if(answer)sci=''
   answer=''
   sci+='('+format(memory,false).replace('-','−')+')'
   el('memory').close();draw();return
  }
  if(k==='MR'){editNumber(null,format(memory,false));el('prompt').textContent='Recall memory';return}
  let action='Clear memory',next=0n
  if(k!=='MC'){
   const operand=scientific?scientificMemory():
    state.draft?operandValue(values.at(-1)??0n,state.rows.length?state.op||'+':'',state.draft):values.at(-1)??0n
   action=format(memory)+' '+(k==='M+'?'+':'−')+' '+format(operand)
   next=memory+(k==='M+'?operand:-operand)
   parse(format(next,false))
  }
  if(save('memory34',String(next))){
   memory=next;draw()
   journal.add('memory',action,format(next),{raw:String(next)})
  }
 }catch(e){notify(e.message)}
})
for(let i=0;i<=10;i++)el('precision').add(new Option(i,i))
el('precision').value=places
el('precision').onchange=e=>{places=+e.target.value;save('places',places);draw()}
for(const key of ['sound','motion','touchFeedback']){
 el(key).checked=read(key,key==='touchFeedback')
 el(key).onchange=()=>{if(key!=='motion'&&el(key).checked)feedback(false,key==='touchFeedback',key==='sound');save(key,el(key).checked);document.body.classList.toggle('reduced',el('motion').checked)}
 if(key==='motion')document.body.classList.toggle('reduced',el(key).checked)
}
let audio
const buttons={}
const defaultKeys='AC ± % ÷ 7 8 9 × 4 5 6 − 1 2 3 + . 0 ⌫ ='.split(' ')
for(const k of defaultKeys){
 const b=buttons[k]=btn('keys',k,()=>{
  press(k)
 })
 b.dataset.key=k
 b.className=k==='='?'commit operator':'+−×÷'.includes(k)?'operator':['AC','±','%'].includes(k)?'utility':'digit'
 if(k==='=')b.textContent='Add/='
 if(k==='⌫'){b.innerHTML=icon('back');b.setAttribute('aria-label','Backspace')}
}
onkeydown=e=>{
 if(document.querySelector('dialog[open]')||el('calc').hidden||e.altKey)return
 if(e.key==='Enter'&&e.target.matches('button:focus-visible')&&!e.target.closest('#keys'))return
 if(e.ctrlKey||e.metaKey){
  if(!scientific&&['z','y'].includes(e.key)){e.preventDefault();undoStep(e.key==='z'&&!e.shiftKey?-1:1)}
  return
 }
 if(e.key==='h')return historyBox()
 const key={'Enter':'=','Escape':'AC','Backspace':'⌫','-':'−','/':'÷','*':'×',',':'.'}[e.key]||e.key
 if(buttons[key]){e.preventDefault();buttons[key].focus({preventScroll:true});buttons[key].click();buttons[key].classList.add('hit');setTimeout(()=>buttons[key].classList.remove('hit'),120)}
 else if(scientific&&['(',')','^'].includes(key))scienceKey(key)
}
draw()
function switchMode(on){
 scientific=on
 el('calc').classList.toggle('scientific',on)
 el('vertical').hidden=on
 buttons['='].textContent=on?'=':'Add/='
 for(const id of ['undo','redo'])el(id).hidden=on
 el('modes').close();el('mode').textContent=on?'Scientific':'Vertical'
 el('science').hidden=!on;el('voice').hidden=on;draw()
}
function solve(s,x=null,raw=false){
 check(s.length<=512,'Expression too long')
 let i=0
 function eat(c){if(s[i]===c){i++;return true}return false}
 function finite(v){
  if(!Number.isFinite(v))throw Error('Undefined or out of range')
  return v
 }
 function sum(){
  let v=product()
  while(true){
   if(eat('+'))v=finite(v+product())
   else if(eat('−'))v=finite(v-product())
   else return v
  }
 }
 function product(){
  let v=power()
  while(true){
   if(eat('×'))v=finite(v*power())
   else if(eat('÷')){
    const divisor=power()
    if(divisor===0)throw Error('Cannot divide by zero')
    v=finite(v/divisor)
   }else return v
  }
 }
 function power(){
  if(eat('−'))return -power()
  if(eat('+'))return power()
  let n=finite(atom())
  if(eat('%'))n/=100
  if(eat('!')){
   if(!Number.isInteger(n)||n<0||n>170)throw Error('Factorial requires an integer from 0 to 170')
   let f=1;for(let j=2;j<=n;j++)f*=j;n=f
  }
  return eat('^')?finite(n**power()):n
 }
 function atom(){
  if(x!==null&&eat('x'))return x
  if(eat('π'))return Math.PI
  if(eat('e'))return Math.E
  const m=s.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:E[+−]?\d+)?/)
  if(m){i+=m[0].length;return Number(m[0].replace('−','-'))}
  const fn=s.slice(i).match(/^[a-z√]+/)?.[0]||''
  i+=fn.length
  if(!eat('('))throw Error('Check expression')
  const n=sum()
  if(!eat(')'))throw Error('Missing closing bracket')
  if(!fn)return n
  if(['asin','acos','atan'].includes(fn)){
   const value=Math[fn](n)
   return x===null&&degrees?value*180/Math.PI:value
  }
  if(fn==='√')return Math.sqrt(n)
  if(fn==='ln')return Math.log(n)
  if(fn==='log')return Math.log10(n)
  const angle=x===null&&degrees?n*Math.PI/180:n
  if(fn==='tan'&&Math.abs(Math.cos(angle))<1e-14)throw Error('Undefined tangent')
  if(!['sin','cos','tan'].includes(fn))throw Error('Unknown function')
  return Math[fn](angle)
 }
 const value=sum()
 if(i!==s.length||!Number.isFinite(value))throw Error('Invalid expression or out of range')
 if(x!==null||raw)return value
 const rounded=Number(value.toPrecision(15))
 return rounded!==0&&Math.abs(rounded)<10**(-places)?rounded.toExponential():String(+rounded.toFixed(places))
}
let lastAnswer=''
function scienceKey(k){
 if(k==='AC')sci=answer=''
 else if(k==='='){
  if(answer)return
  answer=String(solve(sci,null,true));lastAnswer=answer.replaceAll('-','−').replace('e','E')
  journal.add('scientific',sci,solve(sci),{degrees})
 }
 else{
  if(answer&&k!=='⌫')sci='÷×+−^!%±'.includes(k)?'('+lastAnswer+')':''
  answer=''
  if(k==='⌫')sci=sci.slice(0,-1)
  else if(k==='±')sci=sci.startsWith('−')?sci.slice(1):'−'+sci
  else if(sci.length<180)sci+=k+(['sin','cos','tan','asin','acos','atan','ln','log','√'].includes(k)?'(':'')
 }
 draw()
}
const angle=btn('science','DEG',()=>{degrees=!degrees;angle.textContent=degrees?'DEG':'RAD';answer='';draw()})
for(const k of ['(',')','^','√','sin','cos','tan','ln','log','π','e','!','E','1/x','asin','acos','atan','x²','Ans'])btn('science',k,()=>{
 try{
  if(k==='Ans'){
   if(!lastAnswer)return notify('Press = to store an answer')
   if(answer)sci=''
   sci+='('+lastAnswer+')';answer=''
  }else if(k==='x²'||k==='1/x'){
   if(!sci)return notify('Enter an expression first')
   sci=k==='x²'?'('+sci+')^2':'1÷('+sci+')';answer=''
  }else return scienceKey(k)
  draw()
 }catch(e){notify(e.message)}
})

let nextId=0
function addPart(w=12,h=12,q=1){
 const id=++nextId
 const row=document.createElement('div');row.className='row';row.dataset.id=id
 for(const [name,value,max] of [['Width',w,99999],['Length',h,99999],['Qty',q,100]]){
  const l=document.createElement('label');l.textContent=name
  const input=document.createElement('input')
  Object.assign(input,{type:'number',min:1,max,step:name==='Qty'?1:'any',required:true,value})
  l.append(input);row.append(l)
 }
 const del=document.createElement('button');del.textContent='×';del.type='button';del.setAttribute('aria-label','Delete part '+id);del.onclick=()=>row.remove()
 row.prepend('P'+id);row.append(del);el('parts').append(row)
}
const defaultSheet={w:48,h:96,parts:[[24,48,2],[24,24,2],[12,36,1]],unit:'in',rotate:true}
function initSheet(){
 if(nextId)return
 let project=read('sheet',defaultSheet)
if(!Array.isArray(project?.parts)||project.parts.length>100||!project.parts.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))project=defaultSheet
el('sw').value=project.w;el('sh').value=project.h;el('units').value=project.unit;el('rotate').checked=project.rotate
project.parts.forEach(p=>addPart(...p))
}
function pack(w,h,parts,rotate,sort){
 const free=[{x:0,y:0,w,h}],placed=[]
 const score=p=>[p.w*p.h,p.h,p.w][sort]
 for(const p of [...parts].sort((a,b)=>score(b)-score(a))){
  const options=[]
  free.forEach((space,i)=>{
   for(const [a,b] of rotate?[[p.w,p.h],[p.h,p.w]]:[[p.w,p.h]]){
    if(a<=space.w&&b<=space.h)options.push({i,a,b,cost:Math.min(space.w-a,space.h-b)})
   }
  })
  if(!options.length)return null
  const {i,a,b}=options.sort((a,b)=>a.cost-b.cost)[0]
  const space=free.splice(i,1)[0],{x,y}=space
  placed.push({id:p.id,x,y,w:a,h:b})
  const split=sort===1
  free.push({x:x+a,y,w:space.w-a,h:split?space.h:b},{x,y:y+b,w:split?a:space.w,h:space.h-b})
 }
 return placed
}
el('layout').onsubmit=e=>{
 e.preventDefault()
 const w=+el('sw').value,h=+el('sh').value,rotate=el('rotate').checked,unit=el('units').value
 const parts=[],items=[]
 for(const row of el('parts').children){
  const [a,b,q]=Array.from(row.querySelectorAll('input'),n=>+n.value)
  parts.push([a,b,q])
  for(let j=0;j<q;j++)items.push({id:+row.dataset.id,w:a,h:b})
 }
 if(!items.length||items.length>100)return notify('Choose 1–100 parts')
 save('sheet',{w,h,parts,rotate,unit})
 const layouts=[0,1,2].map(n=>pack(w,h,items,rotate,n)).filter(Boolean)
 if(!layouts.length)return notify('No fit found. Try a larger sheet or allow rotation.')
 const unique=[...new Map(layouts.map(l=>[JSON.stringify(l),l])).values()]
 el('layout').hidden=true;el('units').disabled=true
 const plan=el('plan');plan.hidden=false
 function show(index){
  const list=unique[index],used=list.reduce((s,p)=>s+p.w*p.h,0)/(w*h)*100
  plan.innerHTML='<div id="tabs" class="row"></div><h3>'+used.toFixed(1)+'% used · '+(100-used).toFixed(1)+'% waste</h3><div id="map"></div><h3>Cutting checklist · '+unit+'</h3><div id="checks"></div><div id="tools" class="row"></div>'
  unique.forEach((_,i)=>{btn('tabs','Layout '+(i+1),()=>show(i)).disabled=i===index})
  const map=el('map');map.style.aspectRatio=w+'/'+h;map.style.maxWidth=Math.min(300,360*w/h)+'px'
  const lines=['Sheet '+w+' × '+h+' '+unit,'Part, X, Y, Width, Length']
  list.forEach(({x,y,w:a,h:b,id})=>{
   const span=document.createElement('span');span.textContent='P'+id
   Object.assign(span.style,{left:x/w*100+'%',top:y/h*100+'%',width:a/w*100+'%',height:b/h*100+'%',background:'hsl('+id*85+' 65% 85%)'})
   map.append(span)
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox'
   label.append(check,' P'+id+' · '+a+' × '+b+' at ('+x+', '+y+')');el('checks').append(label)
   lines.push([id,x,y,a,b].join(', '))
  })
  btn('tools','Edit parts',()=>{plan.hidden=true;el('layout').hidden=false;el('units').disabled=false})
  btn('tools','Export',()=>download('FlowCalc-layout.txt',lines.join('\n')))
 }
 show(0)
}

// Calculator tools keep their inputs separate from the running tape.
Object.assign(paths,{
 fraction:'M5 19L19 5M4 6h6M7 3v6M14 18h6',
 pen:'M4 16L17 3l4 4-13 13-5 1ZM14 6l4 4M12 21h9',
 linear:'M3 4v17h18M6 15l13-11M7 12v6M16 4v6',
 base:'M8 5L2 12l6 7M16 5l6 7-6 7M14 4l-4 16',
 chart:'M3 3v18h18M4 7C9 7 7 17 12 16S15 4 21 4',
 cash:'M12 2v20M18 6c-2-3-12-3-12 2 0 6 12 2 12 8 0 5-10 5-12 2',
 gold:'M9 4h6l2 6H7ZM4 13h6l2 6H2ZM14 13h6l2 6H12Z',
 measure:'M2 9l14-6 6 12-15 6ZM6 8l2 4M10 6l1 3M14 4l2 4',
 split:'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2ZM9 10h6M9 14h4',
 memory:'M5 5v14M5 5l7 9 7-9v14'
})
const toolModes=[
 ['vertical','Vertical','tape'],['scientific','Scientific mode','grid'],
 ['fractions','Fraction','fraction'],['ink','Handwriting mode','pen'],
 ['linear','Linear','linear'],['base','Base Converter','base'],
 ['graph','Graphing','chart'],['exchange','Currency Converter','cash'],
 ['gold','Gold calculator','gold'],['measure','Measure mode','measure'],
 ['tax','Sales tax','calc'],['change','Percent change','chart'],['unitPrice','Unit price','tag'],
 ['discount','Discount','tag'],['split','Bill Split','split'],['memory','Memory','memory']
]
function markMode(){
 for(const button of el('modeList').children)
  button.setAttribute('aria-current',String(button.dataset.id===(scientific?'scientific':'vertical')))
}
for(const [id,label,glyph] of toolModes){
 const button=btn('modeList',label,()=>{
  if(id==='vertical'||id==='scientific')return switchMode(id==='scientific')
  if(id==='memory')return openBox('memory')
  openTool(id,label)
 })
 button.dataset.id=id
 button.insertAdjacentHTML('afterbegin','<i>'+icon(glyph)+'</i>')
}
function openTool(id,label,category='Currency'){
 finishTool()
 if(id==='exchange'||id==='gold')initConverters()
 el('toolTitle').textContent=label
 for(const section of el('tool').querySelectorAll(':scope > div:not(#toast)'))section.hidden=section.id!==id
 if(id==='exchange'){
  el('exchange').append(el('conversion'))
  el('category').value=category;el('category').onchange()
 }
 if(!el('tool').open)openBox('tool')
 el('tool').scrollTop=0
 if(id==='measure')ruler()
 if(el(id).oninput&&id!=='graph')el(id).oninput()
 if(id==='graph')plot()
 if(id==='ink')drawInk()
}
el('tool').addEventListener('close',()=>{
 if(!el('tool').open)el('convert').append(el('conversion'))
})
el('lengthUnits').onclick=()=>openTool('exchange','Measure conversions','Length')
function check(ok,message){if(!ok)throw Error(message)}
function fields(id){return [...el(id).querySelectorAll('input,select')]}
function calculate(id,fn){
 const run=()=>{
  const output=el(id).querySelector('output')
  try{
   output.textContent=fn(...fields(id).map(node=>node.value.trim()))
   output.dataset.valid=String(output.textContent!=='—'&&!(id==='gold'&&!el('goldRate').value))
  }catch(error){output.textContent=error.message;output.dataset.valid='false'}
 }
 el(id).oninput=run
}
function integer(s){
 check(/^[+-]?\d{1,40}$/.test(s),'Enter whole numbers up to 40 digits')
 return BigInt(s)
}
function gcd(a,b){while(b)[a,b]=[b,a%b];return a<0n?-a:a}
function ratio(n,d){
 check(d!==0n,'Cannot divide by zero')
 if(d<0n){n=-n;d=-d}
 const factor=gcd(n,d)
 n/=factor;d/=factor
 if(d===1n)return String(n)
 const rounded=Number(n)/Number(d)
 return n+' / '+d+'\n≈ '+Number(rounded.toPrecision(10))
}
calculate('fractions',(a,b,op,c,d)=>{
 a=integer(a);b=integer(b);c=integer(c);d=integer(d)
 check(b&&d,'Denominators cannot be zero')
 const [n,den]=op==='÷'?[a*d,b*c]:op==='×'?[a*c,b*d]:[a*d+(op==='+'?b*c:-b*c),b*d]
 const exact=ratio(n,den)
 const abs=x=>x<0n?-x:x
 if(abs(n)<=abs(den)||n%den===0n)return exact
 const divisor=gcd(n,den)
 return exact+'\nMixed '+((n<0n)!==(den<0n)?'−':'')+abs(n/den)+' '+abs(n%den)/divisor+'/'+abs(den)/divisor
})
calculate('linear',(a,b,c)=>{
 const coefficient=parse(a),right=parse(c)-parse(b)
 if(!coefficient)return right?'No solution':'All real numbers'
 return 'x = '+ratio(right,coefficient)
})
const [digits,fromBase,toBase]=fields('base')
for(let i=2;i<=36;i++)for(const box of [fromBase,toBase])box.add(new Option(i,i))
fromBase.value=16;toBase.value=10
function convertBase(s,a,b){
 const sign=s.startsWith('-')?-1n:1n
 const chars=s.toUpperCase().replace(/^[+-]/,'')
 check(chars.length&&/^[a-zA-Z0-9]+$/.test(s.replace(/^[+-]/,'')),'Enter a valid integer')
 check(chars.length<=1024,'Use up to 1,024 digits')
 let n=0n
 for(const ch of chars){
  const v='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(ch)
  check(v>=0&&v<Number(a),'Invalid digit for base '+a)
  n=n*BigInt(a)+BigInt(v)
 }
 return (sign*n).toString(+b).toUpperCase()
}
calculate('base',convertBase)
el('flipBase').onclick=()=>{
 try{
  const converted=convertBase(digits.value.trim(),fromBase.value,toBase.value)
  ;[fromBase.value,toBase.value]=[toBase.value,fromBase.value]
  digits.value=converted;el('base').oninput();stageTool('base')
 }catch(error){notify(error.message)}
}
function cents(n,d=scale){return (100n*n+d/2n)/d}
function money(n){return (n/100n).toLocaleString('en-US')+'.'+String(n%100n).padStart(2,'0')}
calculate('gold',(weight,purity,price,currency)=>{
 if(!price)return el('goldRate').readOnly?'—':'Enter a 24K price'
 const grams=parse(weight),k=parse(purity),rate=parse(price)
 check(grams>0n&&rate>0n,'Enter a positive weight and price')
 check(k>0n&&k<=24n*scale,'Purity must be above 0 and at most 24K')
 const numerator=grams*k*rate,denominator=24n*scale**3n
 return currency+' '+(currency==='JPY'?roundEven(numerator,denominator).toLocaleString('en-US'):money(cents(numerator,denominator)))+'\nFine gold: '+format(roundEven(grams*k*1000000n,24n*scale*scale)*(scale/1000000n))+' g'
})
calculate('split',(bill,tip,count)=>{
 const amount=parse(bill),percent=parse(tip),people=integer(count)
 check(people>0n&&amount>=0n&&percent>=0n,'Enter a nonnegative bill and tip, and at least one person')
 const total=cents(amount*(100n*scale+percent),100n*scale*scale)
 const share=total/people,rest=total%people
 return 'Total '+money(total)+' · Tip '+money(total-cents(amount))+'\n'+(rest?rest+' × '+money(share+1n)+' and '+(people-rest)+' × '+money(share):money(share)+' each')
})
const calibration=el('calibration')
calibration.value=read('calibration',204)
function ruler(){
 const width=el('ruler').clientWidth
 if(!width)return
 calibration.max=Math.max(80,width)
 el('guide').style.width=calibration.value+'px'
 const px=calibration.value/53.98
 const bar=el('ruler');bar.replaceChildren()
 for(let i=0;i*px<width;i++){
  const line=document.createElement('span');line.style.left=i*px+'px'
  if(i%10===0)line.textContent=i/10
  bar.append(line)
 }
}
calibration.oninput=ruler
el('lockScale').onclick=()=>{
 if(save('calibration',calibration.value)){
  journal.add('measure','Card calibration',calibration.value+' px / 53.98 mm',{inputs:[calibration.value]})
  notify('Calibration saved on this device')
 }
}
new ResizeObserver(()=>{if(el('ruler').clientWidth)ruler()}).observe(el('ruler'))

function expression(s){
 return s.trim().replace(/(\d)[eE]([+-]?\d+)/g,'$1E$2').replace(/\s+/g,'').replaceAll('*','×').replaceAll('/','÷').replaceAll('-','−')
  .replaceAll('sqrt','√').replaceAll('pi','π').replace(/(\d|π|x|\))(?=x|π|\(|asin|acos|atan|sin|cos|tan|ln|log|√)/g,'$1×')
}
const graphCanvas=el('plot')
let zoom=1,cx=0,cy=0,drag=null,frame
function canvasColor(name){return getComputedStyle(document.body).getPropertyValue('--'+name).trim()}
function plot(){
 const ctx=graphCanvas.getContext('2d')
 const fn=expression(el('formula').value),output=el('graph').querySelector('output')
 const unit=35*zoom,originX=350-cx*unit,originY=280+cy*unit
 const spacing=2**Math.ceil(Math.log2(82/unit)),stepPx=unit*spacing
 ctx.clearRect(0,0,700,560)
 ctx.strokeStyle=canvasColor('soft');ctx.fillStyle=canvasColor('soft');ctx.font='20px sans-serif'
 function grid(at,horizontal,index){
  ctx.globalAlpha=index===0?.75:.18
  ctx.lineWidth=index===0?2:1
  ctx.beginPath()
  ctx.moveTo(horizontal?0:at,horizontal?at:0)
  ctx.lineTo(horizontal?700:at,horizontal?at:560);ctx.stroke()
  if(index!==0){
   ctx.globalAlpha=1
   ctx.fillText(String((horizontal?-1:1)*index*spacing),horizontal?8:at+3,horizontal?at-5:550)
  }
 }
 for(let i=Math.ceil(-originX/stepPx);i*stepPx+originX<=700;i++)grid(i*stepPx+originX,false,i)
 for(let i=Math.ceil(-originY/stepPx);i*stepPx+originY<=560;i++)grid(i*stepPx+originY,true,i)
 ctx.globalAlpha=1
 ctx.beginPath();ctx.strokeStyle=canvasColor('tone');ctx.lineWidth=4
 let previous=null,valid=0
 for(let px=0;px<=700;px++){
  try{
   const y=originY-solve(fn,(px-originX)/unit)*unit
   if(!Number.isFinite(y)){previous=null;continue}
   valid++
   if(previous===null||Math.abs(y-previous)>550)ctx.moveTo(px,y)
   else ctx.lineTo(px,y)
   previous=y
  }catch{previous=null}
 }
 ctx.stroke()
 output.dataset.valid='false'
 const x=el('trace').value.trim()
 try{
  check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x),'Enter a number')
  const y=solve(fn,+x)
  output.textContent='y = '+Number(y.toPrecision(12));output.dataset.valid='true'
  ctx.beginPath();ctx.fillStyle=canvasColor('tone');ctx.arc(originX+x*unit,originY-y*unit,7,0,2*Math.PI);ctx.fill()
 }catch{output.textContent=valid?'No value at this x':'Check the formula or pan to its domain'}
}
function schedulePlot(){cancelAnimationFrame(frame);frame=requestAnimationFrame(plot)}
el('graph').oninput=schedulePlot
el('in').onclick=()=>{zoom=Math.min(32,zoom*2);plot()}
el('out').onclick=()=>{zoom=Math.max(1/32,zoom/2);plot()}
el('homePlot').onclick=()=>{cx=cy=0;zoom=1;plot()}
graphCanvas.onpointerdown=e=>{
 graphCanvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cy]
}
graphCanvas.onpointermove=e=>{
 if(!drag)return
 const factor=20/(zoom*graphCanvas.clientWidth)
 cx=drag[2]-(e.clientX-drag[0])*factor
 cy=drag[3]+(e.clientY-drag[1])*factor
 schedulePlot()
}
graphCanvas.onlostpointercapture=()=>drag=null

// Local, single-symbol recognition by normalized stroke shape.
// Rank multiple handwriting variants with symmetric nearest-point distance.
const glyphs={
 '0':['50,5 20,10 5,40 8,76 27,97 64,96 90,70 90,30 69,5 50,5'],
 '1':['50,0 50,100','20,24 50,0 50,100 24,100 80,100','15,25 52,0 52,100'],
 '2':['5,27 20,6 58,2 87,16 87,37 4,97 96,97'],
 '3':['4,9 58,2 92,16 83,36 47,48 82,56 95,74 74,95 30,98 3,83'],
 '4':['70,100 70,0 0,67 100,67','14,0 0,60 90,60|65,0 65,100'],
 '5':['95,2 14,2 7,46 54,39 89,53 90,80 65,98 30,97 5,86'],
 '6':['86,4 53,8 15,42 9,77 31,95 75,94 92,70 75,48 36,47 10,63'],
 '7':['2,2 96,2 31,100','0,0 100,0 37,100|23,50 95,50'],
 '8':['55,48 14,27 19,8 50,0 88,14 85,32 17,68 17,87 50,100 86,88 89,69 55,48'],
 '9':['86,43 54,57 18,46 8,20 24,2 72,3 88,21 77,69 43,100','90,21 70,0 26,0 8,26 23,49 61,53 90,29 90,100'],
 '+':['0,50 100,50|50,0 50,100'],
 '−':['0,50 100,50'],
 '×':['0,0 100,100|0,100 100,0'],
 '÷':['0,100 100,0','0,50 100,50|50,0|50,100'],
 '.':['0,0']
}
function normalize(lines){
 const samples=[]
 for(const line of lines){
  samples.push(line[0])
  for(let i=1;i<line.length;i++){
   const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
   const n=Math.ceil(Math.hypot(dx,dy)/4)
   for(let j=1;j<=n;j++)samples.push([x+dx*j/n,y+dy*j/n])
  }
 }
 const points=samples.filter((_,i)=>i%Math.ceil(samples.length/100)===0)
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys)
 const scale=Math.max(w,h,1),left=Math.min(...xs)+w/2,top=Math.min(...ys)+h/2
 if(scale<8)return [[0,0]]
 return points.map(([x,y])=>[(x-left)/scale,(y-top)/scale])
}
function distance(a,b){
 let sum=0
 for(const [x,y] of a){
  let min=Infinity
  for(const [u,v] of b)min=Math.min(min,(x-u)**2+(y-v)**2)
  sum+=min
 }
 return sum/a.length
}
let shapes
const templates=()=>shapes??=Object.entries(glyphs).map(([key,examples])=>[key,examples.map(s=>normalize(s.split('|').map(line=>line.split(' ').map(pair=>pair.split(',').map(Number)))))])
const pad=el('pad'),written=el('written'),inkResult=el('ink').querySelector('output')
let strokes=[],pen=null
function drawInk(){
 const ctx=pad.getContext('2d')
 ctx.clearRect(0,0,pad.width,pad.height)
 ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle=canvasColor('ink')
 for(const line of strokes){
  ctx.beginPath();ctx.moveTo(...line[0]);ctx.lineTo(...line[0])
  for(const p of line)ctx.lineTo(...p)
  ctx.stroke()
 }
}
function resetInk(){
 strokes=[];pen=null;el('matches').replaceChildren();drawInk()
}
function inkPoint(e){
 const r=pad.getBoundingClientRect()
 return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]
}
pad.onpointerdown=e=>{
 if(pen!==null)return
 if(strokes.length>=6)return notify('Choose a match or clear the drawing')
 pen=e.pointerId;pad.setPointerCapture(pen);strokes.push([inkPoint(e)]);drawInk()
}
pad.onpointermove=e=>{
 if(e.pointerId!==pen||strokes.at(-1).length>800)return
 strokes.at(-1).push(inkPoint(e));drawInk()
}
pad.onlostpointercapture=e=>{
 if(e.pointerId!==pen)return
 pen=null
 rankInk()
}
function rankInk(){
 if(!strokes.length)return resetInk()
 const shape=normalize(strokes)
 const choices=templates().map(([key,examples])=>[key,Math.min(...examples.map(p=>distance(shape,p)+distance(p,shape)))])
 choices.sort((a,b)=>a[1]-b[1])
 el('matches').replaceChildren()
 for(const [key] of choices.slice(0,4))btn('matches',key,()=>{
  if(written.value.length<140)written.setRangeText(key,written.selectionStart,written.selectionEnd,'end')
  inkResult.textContent='';resetInk()
 })
}
el('undoStroke').onclick=()=>{strokes.pop();drawInk();rankInk()}
el('erase').onclick=resetInk
written.oninput=()=>inkResult.textContent=''
el('clearInk').onclick=()=>{written.value='';written.oninput();resetInk()}
el('deleteInk').onclick=()=>{
 const a=written.selectionStart,b=written.selectionEnd
 written.setRangeText('',a===b?Math.max(0,a-1):a,b,'end')
 written.oninput()
}
el('evalInk').onclick=()=>{
 try{inkResult.textContent='= '+solve(expression(written.value));captureTool('ink')}
 catch(e){inkResult.textContent=e.message}
}

// Bring the current entry (or the running total) into everyday tools.
function quickTool(id,title){
 const amount=state.draft || (values.length?format(values.at(-1),false):'')
 openTool(id,title)
 const input=el(id).querySelector('input')
 if(amount && amount!=='-' && !amount.endsWith('%')){
  input.value=amount
  input.dispatchEvent(new Event('input',{bubbles:true}))
 }
}
calculate('discount',(price,off,tax)=>{
 const button=el('usePrice')
 button.disabled=true
 const cost=parse(price),rate=parse(off),vat=parse(tax),base=100n*scale
 check(cost>=0n && rate>=0n && rate<=base && vat>=0n,'Enter a nonnegative price, 0–100% off and nonnegative tax')
 const reduced=cost*(base-rate)
 const final=cents(reduced*(base+vat),scale*base*base)
 const raw=money(final).replaceAll(',','')
 parse(raw)
 button.disabled=false
 button.onclick=()=>{
  el('tool').close()
  if(scientific)switchMode(false)
  update({...state,draft:raw})
 }
 return 'Final price '+money(final)+'\nDiscount '+money(cents(cost*rate,scale*base))+' · Tax '+money(final-cents(reduced,scale*base))
})
function feedback(commit,haptic=el('touchFeedback').checked,sound=el('sound').checked){
 if(!sound&&!haptic)return
 try{
  if(window.Android?.keyFeedback)return Android.keyFeedback(commit,haptic,sound)
  if(haptic)navigator.vibrate?.(commit?24:14)
  if(sound&&window.AudioContext){
   audio??=new AudioContext({latencyHint:'interactive'})
   if(audio.state==='suspended')audio.resume().catch(()=>{})
   const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
   o.frequency.value=commit?1050:770
   o.connect(g);g.connect(audio.destination)
   g.gain.setValueAtTime(.16,t)
   g.gain.exponentialRampToValueAtTime(.001,t+(commit?.09:.055))
   o.start(t);o.stop(t+.1)
  }
 }catch{ /* Feedback hardware is optional. */ }
}
const keypad='#keys button,#science button,#memkeys button'
let downKey
document.addEventListener('pointerdown',e=>{
 const key=e.target.closest(keypad)
 if(!key||!e.isPrimary||e.button!==0)return
 downKey=key
 key.classList.add('pressed')
 feedback(key===buttons['='])
},true)
function release(e){
 if(!e.isPrimary)return
 downKey?.classList.remove('pressed')
 downKey=null
}
document.addEventListener('pointerup',release,true)
document.addEventListener('pointercancel',release,true)
let touchActivation=false
document.addEventListener('click',e=>{
 const key=e.target.closest(keypad)
 if(key&&!touchActivation&&!e.detail)feedback(key===buttons['='])
},true)
// Deliver taps on touchend without waiting for a compatibility mouse click.
// Leave long presses, scrolling, keyboard and accessibility clicks intact.
for(const group of ['keys','science','memkeys'].map(el)){
 let tap
 group.addEventListener('touchstart',e=>{
  const point=e.touches[0]
  tap=e.touches.length===1?{x:point.clientX,y:point.clientY,key:e.target.closest('button')}:null
 },{passive:true})
 group.addEventListener('touchcancel',()=>tap=null)
 group.addEventListener('touchend',e=>{
  const start=tap;tap=null
  if(!e.cancelable||!start?.key||e.touches.length||blockHoldClick)return
  e.preventDefault()
  const point=e.changedTouches[0]
  if(Math.hypot(point.clientX-start.x,point.clientY-start.y)>14)return
  touchActivation=true
  try{start.key.click()}finally{touchActivation=false}
 },{passive:false})
}

// Everyday comparisons use the same 34-place fixed point as the tape.
calculate('tax',(amount,rate,mode)=>{
 const use=el('useTax')
 use.disabled=true
 const cost=parse(amount),tax=parse(rate),base=100n*scale
 check(cost>=0n&&tax>=0n,'Use a nonnegative price and rate')
 const result=mode==='add'?cents(cost*(base+tax),base*scale):cents(cost*base,(base+tax)*scale)
 const draft=money(result).replaceAll(',','')
 parse(draft)
 use.disabled=false
 use.onclick=()=>{
  el('tool').close()
  if(scientific)switchMode(false)
  update({...state,draft})
 }
 return (mode==='add'?'Including tax ':'Before tax ')+money(result)+'\nTax '+money(mode==='add'?result-cents(cost):cents(cost)-result)
})
calculate('change',(from,to)=>{
 const a=parse(from),delta=parse(to)-a
 check(a!==0n,'Percentage change from zero is undefined')
 const pct=roundEven(delta*10000n,a<0n?-a:a)
 return (delta>0n?'Increase ':delta<0n?'Decrease ':'No change ')+(delta&&!pct?'<0.01':money(pct<0n?-pct:pct))+'%\nDifference '+format(delta)
})
calculate('unitPrice',(a,qtyA,b,qtyB)=>{
 const x=parse(a),y=parse(b),u=parse(qtyA),v=parse(qtyB)
 check(x>=0n&&y>=0n&&u>0n&&v>0n,'Enter nonnegative prices and positive quantities')
 const diff=x*v-y*u
 const price=(cost,qty)=>{const p=roundEven(cost*100000000n,qty);return cost&&!p?'<0.00000001':format(p*(scale/100000000n))}
 return (diff===0n?'Same unit price':(diff<0n?'A':'B')+' is cheaper')+'\nA per unit  '+price(x,u)+'\nB per unit  '+price(y,v)
})

const quickOptions=[
 ['split','Split bill','people'],['discount','Discount','tag'],['exchange','Convert','swap'],
 ['themes','Themes','palette'],['tax','Tax','calc'],['change','% change','chart'],['unitPrice','Unit price','tag'],
 ['memory','Memory','memory'],['scientific','Scientific','grid'],['fractions','Fraction','fraction'],
 ['graph','Graph','chart'],['measure','Measure','measure'],['ink','Write','pen'],['linear','Linear','linear'],
 ['base','Base','base'],['gold','Gold','gold']
]
const defaults={quick:['split','discount','exchange'],keys:defaultKeys}
const layoutState={}
for(const type of ['quick','keys']){
 const allowed=type==='quick'?quickOptions.map(item=>item[0]):defaultKeys
 const list=read('layout-'+type,null)
 layoutState[type]=Array.isArray(list)&&list.length===defaults[type].length&&new Set(list).size===list.length&&list.every(id=>allowed.includes(id))?list:[...defaults[type]]
}
function shortcut(id){
 const [,label]=quickOptions.find(option=>option[0]===id)
 if(id==='themes'||id==='memory')openBox(id)
 else if(id==='scientific')switchMode(true)
 else if(['split','discount','exchange','tax','change','unitPrice'].includes(id))quickTool(id,label)
 else openTool(id,toolModes.find(mode=>mode[0]===id)[1])
}
const strip=document.querySelector('.quick')
function applyLayout(type){
 if(type==='keys'){
  el('keys').replaceChildren(...layoutState.keys.map(k=>buttons[k]))
  return
 }
 strip.replaceChildren(...layoutState.quick.map(id=>{
  const [,label,glyph]=quickOptions.find(item=>item[0]===id)
  const button=document.createElement('button')
  button.innerHTML=icon(glyph)+'<span>'+label+'</span>'
  button.title='Hold to change shortcut'
  button.onclick=()=>shortcut(id)
  return button
 }))
}
let editingLayout
function customize(type,slot=null){
 editingLayout=type
 el('custom').dataset.layout=type
 const quick=type==='quick'
 const list=layoutState[type]
 const label=id=>quick?quickOptions.find(item=>item[0]===id)[1]:id==='='?'Add/=':id
 Array.from(el('customTabs').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(quick?0:1))))
 el('customHint').textContent=slot===null?(quick?'Choose a shortcut to replace or move.':'Choose two keys to swap their positions.'):(quick?'Pick a tool below or tap another shortcut to swap.':'Choose a key to swap with '+label(list[slot])+'.')
 el('positions').replaceChildren()
 el('available').replaceChildren()
 list.forEach((id,index)=>{
  const b=btn('positions',label(id),()=>{
   if(slot===null||index===slot)return customize(type,slot===null?index:null)
   list[index]=list[slot];list[slot]=id
   commitLayout()
  })
  b.setAttribute('aria-pressed',String(slot===index))
 })
 if(quick&&slot!==null){
  for(const [id,title,glyph] of quickOptions){
   const b=btn('available',title,()=>{
    const other=list.indexOf(id)
    if(other>=0)list[other]=list[slot]
    list[slot]=id
    commitLayout()
   })
   b.insertAdjacentHTML('afterbegin',icon(glyph))
   b.setAttribute('aria-pressed',String(list[slot]===id))
  }
 }
 if(!el('custom').open)openBox('custom')
 el('custom').scrollTop=0
}
function commitLayout(){
 save('layout-'+editingLayout,layoutState[editingLayout])
 applyLayout(editingLayout)
 customize(editingLayout)
}
function resetLayout(){
 layoutState[editingLayout]=[...defaults[editingLayout]]
 commitLayout()
}
// A touch release can synthesize a click inside the newly opened dialog.
// Only allow a selection after a fresh press, or via the keyboard.
let blockHoldClick=false
document.addEventListener('pointerdown',()=>{blockHoldClick=false},true)
document.addEventListener('click',event=>{
 if(blockHoldClick&&event.detail){
  event.preventDefault()
  event.stopImmediatePropagation()
 }
},true)
for(const type of ['quick','keys']){
 applyLayout(type)
 const group=type==='quick'?strip:el('keys')
 let hold,origin
 function cancel(){clearTimeout(hold);origin=null}
 group.addEventListener('pointerdown',event=>{
  cancel()
  const target=event.target.closest('button')
  if(!target||event.button!==0||!event.isPrimary)return
  origin=event
  hold=setTimeout(()=>{
   blockHoldClick=true
   customize(type,Array.from(group.children).indexOf(target))
   cancel()
  },520)
 })
 group.addEventListener('pointermove',event=>{
  if(origin&&Math.hypot(event.clientX-origin.clientX,event.clientY-origin.clientY)>10)cancel()
 })
 for(const name of ['pointercancel','pointerup','pointerleave'])group.addEventListener(name,cancel)
 group.addEventListener('contextmenu',event=>event.preventDefault())
 group.addEventListener('touchend',event=>{
  if(blockHoldClick&&event.cancelable)event.preventDefault()
 },{passive:false})
}
