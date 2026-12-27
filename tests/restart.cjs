const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
  const p=await b.newPage({viewport:{width:360,height:780}})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  await p.goto(process.env.SITE)
  await p.waitForTimeout(480)
  await p.screenshot({path:'/tmp/smart-home.png'})
  for(let i=1;i<=5;i++){
   await p.evaluate(()=>{press('AC');for(const k of '1000+500−200×2=+12.50')press(k)})
   await p.reload()
   await p.click('[aria-label=History]')
   await p.waitForFunction(n=>el('events').childElementCount===n,i*4)
   const count=await p.locator('#events button').count()
   console.log('cycle',i,count,'rows',await p.textContent('#historyStatus'),errors)
   if(count!==i*4)console.log(await p.evaluate(()=>[Object.keys(localStorage).filter(k=>k.startsWith('fc-inflight')),state.head,el('events').textContent]))
   assert.equal(count,i*4)
   await p.click('#tape .close')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
