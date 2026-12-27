// Run with node tools/compare.cjs OLD_ASSETS NEW_ASSETS. Uses a local bridge stub
// to isolate the HTML renderer from Android startup and SQLite disk latency.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
 try{
  const dirs=process.argv.slice(2)
  const results=dirs.map(()=>[])
  for(let i=0;i<5;i++)for(const n of i%2?[1,0]:[0,1]){
   const page=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
   await page.addInitScript(()=>window.Android={historyPut:()=>true})
   await page.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(url.hostname!=='appassets.androidplatform.net')return r.abort()
    return r.fulfill({path:path.join(dirs[n],url.pathname)})
   })
   await page.goto('https://appassets.androidplatform.net/index.html',{waitUntil:'domcontentloaded'})
   const ready=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)
   assert.equal(await page.textContent('#result'),'0')
   if(i===0&&n===1){
    await page.waitForTimeout(400)
    await page.screenshot({path:'/tmp/final17.png'})
   }
   await page.evaluate(()=>{
    window.latencies=[]
    let released
    document.addEventListener('touchend',()=>released=performance.now(),true)
    new MutationObserver(()=>{
     if(released){latencies.push(performance.now()-released);released=null}
    }).observe(el('operand'),{childList:true,subtree:true})
   })
   for(const digit of '12345')await page.locator('[data-key="'+digit+'"]').tap()
   assert.equal(await page.textContent('#operand'),'12,345')
   const tap=await page.evaluate(()=>latencies.sort((a,b)=>a-b)[2])
   assert(Number.isFinite(tap))
   await page.evaluate(()=>update({...empty(),rows:Array.from({length:10001},(_,j)=>[j?'+':'','1'])},false,true))
   await page.reload({waitUntil:'domcontentloaded'})
   const data=await page.evaluate(()=>{
    const restore=performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd
    const t=performance.now()
    for(let j=0;j<50;j++){press('1');press('=')}
    renderTape()
    return {restore,burst:performance.now()-t}
   })
   assert.equal(await page.textContent('#result'),'10,051')
   results[n].push({ready,tap,...data})
   await page.close()
  }
  results.forEach((rows,n)=>{
   console.log(dirs[n],rows)
   for(const key of ['ready','restore','burst','tap'])console.log(key,'median ms',rows.map(s=>s[key]).sort((a,b)=>a-b)[2])
  })
 }finally{await b.close()}
})()
