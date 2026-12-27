const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
  const p=await b.newPage({viewport:{width:390,height:844}})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(10000)
  await p.addInitScript(()=>{
   if(sessionStorage.seeded)return
   sessionStorage.seeded='yes'
   const damaged={theme:'Missing',memory34:'x',places:35,sheet:{},state:{rows:null},saved:[null], 'layout-keys':['1']}
   for(const [key,val] of Object.entries(damaged))localStorage.setItem('fc-'+key,JSON.stringify(val))
  })
  p.setDefaultNavigationTimeout(30000)
 await p.goto(process.env.SITE)
  assert.equal(await p.textContent('#result'),'0')
  assert.deepEqual(errors,[])
  const results=await p.evaluate(()=>{
   const invalid=['1÷(1÷0)','1÷(10^500)','1÷ln(0)','tan(90)','(−1)!']
   for(const s of invalid){
    let failed=false
    try{solve(s)}catch{failed=true}
    if(!failed)throw Error(s)
   }
   switchMode(true)
   for(const k of '2−5=^2')press(k)
   const square=el('result').textContent
   press('=');press('±')
   const negated=el('result').textContent
   el('memkeys').children[2].click()
   if(format(memory)!=='-9')throw Error('Wrong scientific memory')
   scienceKey('AC')
   el('memkeys').children[1].click()
   if(solve(sci)!=='-9')throw Error('Recall failed')
   switchMode(false)
   let n=0
   const rows=[['','0']]
   for(let i=1;i<=100000;i++){
    const cents=(i*37)%1000,op=i%3?'+':'−'
    rows.push([op,(cents/100).toFixed(2)])
    n+=op==='+'?cents:-cents
   }
   const start=performance.now()
   update({...empty(),rows})
   renderTape(true)
   const ms=performance.now()-start
   if(values.at(-1)!==BigInt(n)*scale/100n)throw Error('sum drift')
   const rows2=rows.slice()
   rows2[1]=['+','100.37']
   update({...empty(),rows:rows2})
   if(values.at(-1)!==BigInt(n+10000)*scale/100n)throw Error('replay error')
   undoStep(-1);undoStep(1)
   if(values.at(-1)!==BigInt(n+10000)*scale/100n)throw Error('redo error')
   return {ms,square,negated,total:el('result').textContent}
  })
  console.log('100,001 rows',results)
  assert.equal(results.square,'9');assert.equal(results.negated,'-9')
  await p.reload()
  assert.equal(await p.textContent('#result'),results.total)
  for(const [width,height] of [[390,844],[820,640],[360,740],[390,844]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(200)
   await p.waitForSelector('#ledger .last')
   assert(await p.evaluate(()=>Number.isFinite(rowHeight)&&rowHeight>0&&ledger.childElementCount<30&&Math.abs(ledger.lastChild.getBoundingClientRect().bottom-viewport.getBoundingClientRect().bottom)<2))
  }
  await p.evaluate(()=>{viewport.scrollTop=0})
  await p.waitForSelector('[title="Edit entry 1"]')
  await p.click('[aria-label="History"]')
  await p.evaluate(()=>{
   const saveItem=Storage.prototype.setItem
   Storage.prototype.setItem=function(k,v){
    if(k==='fc-saved')throw Error('quota exceeded')
    return saveItem.call(this,k,v)
   }
   el('title').value='Unsaved'
   el('saveTape').requestSubmit()
   Storage.prototype.setItem=saveItem
  })
  assert.equal(await p.inputValue('#title'),'Unsaved')
  assert.equal(await p.locator('#saved .row').count(),0)
  await p.fill('#title','Long tape');await p.click('#saveTape button')
  await p.click('#tape .close')
  await p.keyboard.press('Escape')
  await p.keyboard.type('100+10%-20%=')
  assert.equal(await p.textContent('#result'),'88')
  await p.keyboard.type('/0=')
  assert.equal(await p.textContent('#result'),'88')
  await p.click('[aria-label="History"]')
  await p.click('#namedTab');await p.click('#saved .row button:first-child')
  assert.equal(await p.textContent('#result'),results.total)
  await p.click('.quick button:last-child')
  await p.waitForFunction(()=>localStorage.getItem('flow-rates'))
  const fx=await p.evaluate(()=>JSON.parse(localStorage.getItem('flow-rates')))
  await p.route('**/v6/latest/USD',route=>route.fulfill({json:{...fx,observations:{...fx.observations,INR:fx.observations.INR-100},time_last_update_unix:fx.time_last_update_unix-100,rates:{...fx.rates,INR:'2'}}}))
  await p.click('#reload')
  await p.waitForFunction(()=>el('asof').textContent.includes('Saved'))
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('flow-rates')).rates.INR),fx.rates.INR)
  assert.deepEqual(errors,[])
  console.log('Audit PASS')
 }finally{await b.close()}
})()
