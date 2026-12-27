const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
  const samples=[]
  for(let i=0;i<5;i++){
   const page=await b.newPage({viewport:{width:390,height:844}})
   await page.goto(process.env.SITE,{waitUntil:'domcontentloaded'})
   const start=await page.evaluate(()=>performance.now())
   await page.evaluate(()=>update({...empty(),rows:Array.from({length:10001},(_,i)=>[i?'+':'','1'])},false,true))
   await page.reload({waitUntil:'domcontentloaded'})
   const data=await page.evaluate(()=>{
    const restore=performance.now()
    for(let j=0;j<50;j++){press('1');press('=')}
    return {restore,commit:(performance.now()-restore)/50,total:values.at(-1)===10051n*scale}
   })
   assert(data.total)
   await page.reload()
   assert.equal(await page.textContent('#result'),'10,051')
   samples.push({start,...data})
   await page.close()
  }
  for(const key of ['start','restore','commit'])console.log(key,'ms median',samples.map(s=>s[key]).sort((a,b)=>a-b)[2])
 }finally{await b.close()}
})()
