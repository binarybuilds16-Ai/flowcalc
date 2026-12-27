let convertersReady=false
function initConverters(){
  if(convertersReady)return
  convertersReady=true
  const codes='USD INR EUR GBP AED SAR JPY AUD CAD CHF'.split(' ')
  const source=el('source'),target=el('target'),amount=el('amount')
  for(const box of [source,target]) for(const code of codes) box.add(new Option(code,code))
  target.value='INR'
  const groups={
    Length:{m:1,cm:.01,mm:.001,km:1000,in:.0254,ft:.3048,mi:1609.344},
    Mass:{kg:1,g:.001,lb:.45359237,oz:.028349523125},
    Temperature:{'°C':1,'°F':1,K:1},
    Area:{'m²':1,'km²':1000000,'ft²':.09290304,acre:4046.8564224},
    Volume:{L:1,mL:.001,'m³':1000,'US gal':3.785411784},
    Speed:{'km/h':1,'m/s':3.6,mph:1.609344},
    Time:{s:1,min:60,h:3600,day:86400},
    Storage:{B:1,KB:1000,MB:1e6,GB:1e9,KiB:1024,MiB:1048576,GiB:1073741824}
  }
  const category=el('category')
  for(const key in groups)category.add(new Option(key,key))
  category.onchange=()=>{
    const group=groups[category.value]
    for(const box of [source,target]){
      box.replaceChildren()
      for(const unit of group?Object.keys(group):codes)box.add(new Option(unit,unit))
    }
    target.selectedIndex=1;el('rateinfo').hidden=!!group;render();if(!group)refresh()
  }
  function render(){
    const out=el('converted')
    const group=groups[category.value]
    el('unitQuote').textContent=''
    if(group){
      const literal=amount.value.trim()
      const x=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(literal)?Number(literal):NaN,a=source.value,b=target.value
      let v=x*group[a]/group[b]
      if(group===groups.Temperature){
        const c=a==='°C'?x:a==='K'?x-273.15:(x-32)*5/9
        const invalid=x<({'°C':-273.15,'°F':-459.67,K:0})[a]
        v=invalid?NaN:a===b?x:b==='°C'?c:b==='K'?Math.max(0,c+273.15):c*9/5+32
      }
      out.textContent=Number.isFinite(v)?(v!==0&&Math.abs(v)<1e-10?Number(v.toPrecision(10)).toExponential():v.toLocaleString('en-US',{maximumFractionDigits:10})):'Check number'
      return
    }
    if(source.value===target.value){
      el('asof').textContent='Same currency'
      try{out.textContent=format(parse(amount.value.trim()))}catch{out.textContent='Check number'}
      return
    }
    if(!current){out.textContent='—';el('asof').textContent='Rates unavailable';return}
    el('asof').textContent=observation(source.value,target.value)
    try{
      const a=parse(String(current.rates[source.value])),b=parse(String(current.rates[target.value]))
      const unit=roundEven(b*100000000n,a)
      el('unitQuote').textContent='Daily reference · 1 '+source.value+' = '+format(unit*(scale/100000000n))+' '+target.value
      const x=parse(amount.value.trim()),minor=target.value==='JPY'?1n:100n
      out.textContent=format(roundEven(x*b*minor,a*scale)*(scale/minor))
    }catch{out.textContent='Check number'}
  }
  let current,spot,manual=false,refreshing,checking
  const rate=el('goldRate'),code=el('goldCode')
  const custom={}
  function validate(data,gold){
    const ts=data.time_last_update_unix
    const fetched=data.fetched
    check(Number.isSafeInteger(fetched)&&fetched>0&&fetched<=Date.now()/1000+300,'Invalid refresh time')
    check(Number.isSafeInteger(ts)&&ts>0&&ts<=fetched+300&&ts<=Date.now()/1000+300,'Invalid date')
    const validPrice=n=>{
      const value=parse(String(n))
      return value>=scale/100000000n&&value<1000000n*scale
    }
    if(gold){
      check(data.currency==='USD'&&data.symbol==='XAU'&&validPrice(data.usd_per_troy_ounce),'Invalid quote')
    }else{
      check(data.base_code==='USD'&&codes.every(c=>validPrice(data.rates[c]))&&String(data.rates.USD)==='1','Invalid currency feed')
      for(const code of codes.slice(1)){
        const date=data.observations[code]
        check(Number.isSafeInteger(date)&&date>=ts&&date<=fetched+300&&date<=Date.now()/1000+300,'Invalid currency date')
      }
    }
    return data
  }
  function savedQuote(gold){
    try{
      const data=(gold?spot:current)||JSON.parse(localStorage.getItem(gold?'fc-spot':'flow-rates'))
      return {...validate(data,gold),fallback:true}
    }catch{return null}
  }
  async function load(gold){
    const saved=savedQuote(gold)
    try{
      const response=await fetch(gold?'/api/gold':'/v6/latest/USD',{cache:'no-store',signal:AbortSignal.timeout(14000)})
      if(!response.ok)throw Error()
      const data=validate(await response.json(),gold)
      if(saved&&(data.time_last_update_unix<saved.time_last_update_unix||
        (!gold&&codes.slice(1).some(c=>data.observations[c]<saved.observations[c]))))return saved
      try{localStorage.setItem(gold?'fc-spot':'flow-rates',JSON.stringify(data))}catch{}
      return data
    }catch{return saved}
  }
  function observation(...pair){
    const dates=pair.filter(c=>c!=='USD').map(c=>current.observations?.[c]||current.time_last_update_unix)
    const date=new Date((dates.length?Math.min(...dates):current.time_last_update_unix)*1000)
    return (current.fallback?'Saved · ':'')+(Date.now()-date>172800000?'Stale · ':'')+date.toISOString().slice(0,10)
  }
  function renderGold(){
    const currency=code.value
    const status=el('goldTime')
    if(manual){rate.value=custom[currency]||''}
    else if(!spot||(!current&&currency!=='USD')){
      rate.value=''
      status.textContent=checking?'Checking prices…':'Price unavailable. Try again or use My price.'
    }else{
      const fx=currency==='USD'?scale:parse(String(current.rates[currency]))
      // One troy ounce is exactly 31.1034768 grams.
      const unit=roundEven(parse(String(spot.usd_per_troy_ounce))*fx,parse('31.1034768'))
      rate.value=format(roundEven(unit,scale/100000000n)*(scale/100000000n),false)
      const date=new Date(spot.time_last_update_unix*1000)
      status.textContent=(spot.fallback?'Saved · ':'')+(Date.now()-date>900000?'Stale · ':'')+
        '$'+spot.usd_per_troy_ounce+' / troy oz · '+date.toLocaleString()+
        (currency==='USD'?'':'\nFrankfurter daily FX · '+observation(currency))
    }
    el('gold').oninput()
  }
  function refresh(){
    if(refreshing)return refreshing
    if(!current){current=savedQuote(false);render()}
    el('reload').disabled=true;el('asof').textContent='Checking…'
    refreshing=load(false).then(data=>{
      current=data
      render()
      if(!manual)renderGold()
      window.dispatchEvent(new Event('quotesReady'))
    }).finally(()=>{refreshing=null;el('reload').disabled=false})
    return refreshing
  }
  function checkSpot(){
    if(checking||manual)return
    if(!spot)spot=savedQuote(true)
    el('goldRefresh').disabled=true
    checking=Promise.all([load(true),code.value==='USD'?null:refresh()]).then(([data])=>{spot=data})
      .finally(()=>{checking=null;el('goldRefresh').disabled=false;renderGold();window.dispatchEvent(new Event('quotesReady'))})
    renderGold()
  }
  function setManual(value){
    manual=value
    el('manual').setAttribute('aria-pressed',String(value))
    el('spot').setAttribute('aria-pressed',String(!value))
    rate.readOnly=!value;rate.placeholder=value?'Enter rate':'—'
    el('pricing').hidden=value
    renderGold()
    if(value)rate.focus()
    else checkSpot()
  }
  el('manual').onclick=()=>setManual(true)
  el('spot').onclick=()=>setManual(false)
  el('goldRefresh').onclick=checkSpot
  rate.oninput=()=>{if(manual)custom[code.value]=rate.value}
  code.oninput=()=>renderGold()
  code.onchange=()=>{renderGold();if(!manual&&code.value!=='USD')refresh()}
  let goldVisible=false,converterVisible=false
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.target===el('gold')){
        goldVisible=e.isIntersecting
        if(goldVisible)checkSpot()
      }else{
        converterVisible=e.isIntersecting
        if(converterVisible&&category.value==='Currency')refresh()
      }
    }
  })
  observer.observe(el('gold'));observer.observe(el('conversion'))
  function resume(){
    if(document.hidden)return
    if(goldVisible)checkSpot()
    if(converterVisible&&category.value==='Currency'&&(!current||current.fallback||Date.now()-current.fetched*1000>=3600000))refresh()
  }
  setInterval(resume,60000)
  window.addEventListener('online',resume)
  document.addEventListener('visibilitychange',resume)
  el('swap').onclick=()=>{[source.value,target.value]=[target.value,source.value];render()}
  for(const node of [amount,source,target])node.oninput=render
  el('reload').onclick=refresh
}
