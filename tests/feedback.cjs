const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.calls=[]
  window.Android={keyFeedback:(...args)=>calls.push(args)}
 })
 await p.goto(process.env.SITE)
 await p.screenshot({path:'/tmp/new17.png'})
 const hit=k=>p.locator('[data-key="'+k+'"]').tap()
 await hit('7')
 assert.equal(await p.textContent('#operand'),'7')
 assert.deepEqual(await p.evaluate(()=>calls),[[false,true,false]])
 await p.evaluate(()=>el('sound').click())
 await hit('+');await hit('2');await hit('=')
 assert.equal(await p.textContent('#result'),'9')
 assert.deepEqual(await p.evaluate(()=>calls.slice(1)),[[false,false,true],[false,true,true],[false,true,true],[true,true,true]])
 await p.evaluate(()=>el('touchFeedback').click())
 await hit('0')
 assert.deepEqual(await p.evaluate(()=>calls.at(-1)),[false,false,true])
 await p.evaluate(()=>{el('sound').click();calls.length=0})
 await hit('3')
 assert.deepEqual(await p.evaluate(()=>calls),[])
 await p.reload()
 await p.evaluate(()=>{el('sound').click();switchMode(true)})
 await p.locator('#science button').first().tap()
 assert.deepEqual(await p.evaluate(()=>calls.at(-1)),[false,false,true])
 await p.evaluate(()=>switchMode(false))
 const themes=await p.evaluate(()=>Object.keys(window.document.body.dataset)&&Array.from(el('choices').children,x=>x.dataset.theme))
 const icons=new Set()
 for(const name of themes){
  await p.evaluate(name=>applyTheme(name),name)
  const icon=await p.locator('.mobileBrand svg').first().screenshot()
  icons.add(icon.toString('base64'))
 }
 assert.equal(icons.size,8)
 assert.deepEqual(errors,[])
 console.log('Touch, feedback settings, scientific keys and 8 themed icons PASS')
 }finally{await b.close()}
})()
