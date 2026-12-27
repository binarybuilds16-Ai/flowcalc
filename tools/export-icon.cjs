// Render the vector full bleed so the store can apply its own launcher mask.
const {chromium}=require('playwright')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
 try{
  const page=await browser.newPage({viewport:{width:512,height:512}})
  const svg=fs.readFileSync('favicon.svg','utf8').replace('rx="23"','rx="0"')
  await page.setContent('<style>body{margin:0}</style>'+svg)
  await page.screenshot({path:'FlowCalc-icon.png'})
 }finally{await browser.close()}
})()
