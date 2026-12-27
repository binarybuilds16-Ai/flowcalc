const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
  const p=await browser.newPage({viewport:{width:360,height:780}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',d=>d.accept())
  await p.goto(process.env.SITE)
  const results=await p.evaluate(()=>{
   function run(id,inputs){
    fields(id).forEach((f,i)=>f.value=inputs[i])
    el(id).oninput()
    return el(id).querySelector('output').textContent
   }
   const out=[
    run('fractions',['1','0','+','3','4']),
    run('fractions',['1','2','÷','0','4']),
    run('linear',['0','3','3']),run('linear',['0','1','3']),
    run('base',['FFFF','2','10']),run('base',['-1010','2','10']),
    run('change',['0','100']),run('tax',['123','-1','add']),
    run('discount',['100','101','1']),run('unitPrice',['10','0','8','5']),
    run('split',['10.01','0','3']),run('split',['1','0','0'])
   ]
   for(const key of '1200+10%−20%=')press(key)
   return out
  })
  for(const [i,re] of [/zero/,/zero/,/All real numbers/,/No solution/,/Invalid digit/,/^-10$/,/undefined/,/nonnegative/,/100%/,/positive quantities/,/2 × 3.34 and 1 × 3.33/,/at least one/].entries())assert.match(results[i],re)
  await p.click('[aria-label=History]')
  await p.waitForSelector('#events button:nth-child(3)')
  await p.fill('#title','Protected')
  await p.click('#saveTape button')
  await p.click('#recentTab')
  await p.waitForFunction(()=>el('historyStatus').textContent.includes('backed up'))
  await p.click('#clearRecent')
  await p.waitForFunction(()=>!read('clearPending',false)&&!el('events').childElementCount)
  await p.reload()
  assert.equal(await p.textContent('#result'),'1,056')
  await p.click('[aria-label=History]')
  await p.waitForFunction(()=>el('events').textContent.includes('appear here'))
  assert.equal(await p.evaluate(async()=>{
   const res=await fetch('/api/history',{headers:{'X-Flow-History':read('journalKey','')}})
   return (await res.json()).events.length
  }),0)
  await p.click('#namedTab')
  assert.match(await p.textContent('#saved'),/Protected/)
  assert.deepEqual(errors,[])
  console.log('Invalid input, exact cent allocation and isolated deletion PASS')
 }finally{await browser.close()}
})()
