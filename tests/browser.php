<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }
if(count($argv)<3){
    fwrite(STDERR,"Usage: php tests/browser.php LOCAL_URL TEMP_SAVE [SCREENSHOTS_DIR] [CHROME_DEBUG_PORT] [campaign-before|campaign-after|reference|reference-live]\n");
    exit(2);
}
$javascript=<<<'JS'
import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile,access} from 'node:fs/promises'

const [base,expectedSave,output='docs/screenshots',port='18921',campaignMode]=process.argv.slice(2)
assert.ok(base&&expectedSave,'Pass the local game URL and disposable save path.')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname)&&base.endsWith('/'),'A loopback game URL with a trailing slash is required.')
const debug='http://127.0.0.1:'+port
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const browserInfo=await fetch(debug+'/json/version').then(r=>r.json())
const ws=new WebSocket(browserInfo.webSocketDebuggerUrl)
await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
let count=0
const pending=new Map(),issues=[],requests=new Map(),badResponses=[]
const infoBySession=new Map(),contexts=[]
ws.onmessage=event=>{
 const m=JSON.parse(event.data)
 if(m.id){
  const entry=pending.get(m.id)
  if(!entry)return
  const {resolve,reject,timer}=entry
  clearTimeout(timer)
  pending.delete(m.id)
  if(m.error)reject(new Error(JSON.stringify(m.error)))
  else resolve(m.result)
 }
 if(m.method==='Network.requestWillBeSent'){
  const req=m.params.request
  const url=new URL(req.url)
  if(['http:','https:'].includes(url.protocol)&&url.origin!==new URL(base).origin)
   issues.push('Unexpected external game request: '+url.origin)
  if(req.postData){
   const {cmd,id,map,dir,from}=JSON.parse(req.postData)
   requests.set(m.params.requestId,{cmd,id,map,dir,from})
  }
 }
 if(m.method==='Network.responseReceived'){
  const {status,url}=m.params.response
  if(status>=400)badResponses.push({status,url,action:requests.get(m.params.requestId)})
  requests.delete(m.params.requestId)
 }
 if(m.method==='Runtime.exceptionThrown')issues.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)
 if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type)){
  issues.push(m.params.args.map(a=>a.value||a.description).join(' '))
 }
 if(m.method==='Log.entryAdded'){
  const e=m.params.entry
  if(e.level==='error'||e.level==='warning'){
   const info=infoBySession.get(m.sessionId)
   if(!info?.offline||!e.text.includes('ERR_INTERNET_DISCONNECTED'))issues.push(e.text)
  }
 }
}
function cdp(method,params={},sessionId){
 const id=++count
 return new Promise((resolve,reject)=>{
  const timeout=new Error('Chrome command timed out: '+method)
  const timer=setTimeout(()=>{pending.delete(id);reject(timeout)},12000)
  pending.set(id,{resolve,reject,timer})
  ws.send(JSON.stringify({id,method,params,sessionId}))
 })
}
async function create(width,height,touch=false){
 const {browserContextId}=await cdp('Target.createBrowserContext')
 contexts.push(browserContextId)
 const {targetId}=await cdp('Target.createTarget',{url:'about:blank',browserContextId,newWindow:true,width,height})
 const {sessionId}=await cdp('Target.attachToTarget',{targetId,flatten:true})
 const send=(method,params)=>cdp(method,params,sessionId)
 let touchMode=touch
 const info={offline:false}
 infoBySession.set(sessionId,info)
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');await send('Network.enable')
 await send('Emulation.setFocusEmulationEnabled',{enabled:true})
 const resize=async(width,height,touch=false)=>{
  touchMode=touch
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch})
  await send('Emulation.setTouchEmulationEnabled',{enabled:touch})
 }
 await resize(width,height,touch)
 const evalIn=async expression=>{
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
  return r.result.value
 }
 const wait=async(expr,label=expr,timeout=46000)=>{
  const start=Date.now()
  while(Date.now()-start<timeout){
   try{if(await evalIn(expr))return}catch(e){if(!String(e).includes('not defined'))throw e}
   await pause(95)
  }
  throw new Error('Timed out: '+label+' '+JSON.stringify(await evalIn(`typeof state==='undefined'||!state?null:{map:map.id,me:me(),phase:state.music.stage,visibility:document.visibilityState,modal,route:route.length,journey,notice:$('toast').textContent}`)))
 }
 const focus=()=>send('Page.bringToFront')
 async function pointer(x,y,isTouch=touchMode){
  await focus()
  if(isTouch){
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1})
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})
  }
 }
 async function click(selector){
  const point=await evalIn(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.getClientRects().length&&!e.disabled);if(!e)throw new Error('Button unavailable: '+${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`)
  await pointer(...point)
 }
 const button=action=>click(`[data-do="${action}"]`)
 const choose=action=>click(`#sheet [data-do="${action}"]`)
 async function key(key,type){await focus();await send('Input.dispatchKeyEvent',{type,key,windowsVirtualKeyCode:{ArrowRight:39,ArrowLeft:37,ArrowUp:38,ArrowDown:40,Escape:27,Enter:13,Tab:9,m:77}[key]})}
 async function reload(){await focus();await send('Page.reload',{ignoreCache:true});await pause(280);await wait('!!state')}
 async function capture(name){
  await wait("$('arrival').hidden")
  await pause(180)
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
  await writeFile(output+'/'+name+'.png',Buffer.from(shot.data,'base64'))
 }
 await focus()
 await send('Page.navigate',{url:base})
 await wait("!$('enter').disabled")
 return {send,resize,eval:evalIn,wait,click,button,choose,pointer,key,reload,capture,focus,info}
}
async function login(p,name,code){
 if(code){
  await p.click('[data-mode="create"]')
  await p.click('[data-skin="1"]')
  await p.click('[data-pet="1"]')
 }
 await p.eval(`$('player').value=${JSON.stringify(name)};$('pin').value='1234';$('code').value=${JSON.stringify(code||'')}`)
 await p.click('#enter')
 await p.wait('!!state')
}
const close=p=>p.choose('close')
async function mapTo(p,id,mapId){
 await p.button('map');await p.choose('go:'+id)
 await p.wait(`map.id===${JSON.stringify(mapId)}`)
}
async function stopAt(p,id,modal='side'){
 await p.button('map');await p.choose('go:'+id)
 await p.wait(`modal===${JSON.stringify(modal)}`,id)
}
async function playMossbank(p,crossFirst){
 if(crossFirst){
  await stopAt(p,'bell_ferry','boarding')
  await p.choose('boardFerry')
  await p.wait("map.id==='reedcross' && !crossing")
  await stopAt(p,'bell_return','boarding')
  await p.choose('boardFerry')
  await p.wait("map.id==='mossbank' && !crossing")
 }
 for(let step=0;step<7;step++){
  const id=await p.eval('goal()')
  await p.button('book');await p.choose('go:'+id)
  await p.wait(step===4?"modal==='sol'":"modal==='quest'")
  if(step===4){
   assert.ok(await p.eval(`Boolean(document.querySelector('[data-do=readTicket]') && document.querySelector('[data-do="go:bell_ferry"]'))`))
   await p.choose('helpSol')
   await p.wait("modal==='quest'")
  }
  if(step===2){
   for(let n=0;n<3;n++)await p.choose('tap')
  }
  await p.choose(['quest:yes','quest:Sing','ring','quest:reed','boat:3','quest:star','quest:finish'][step])
  await p.wait(`state.step===${step+1} && $('shade').hidden`)
 }
 const s=await p.eval('({medals:me().medals,team:me().team,ticket:state.discoveries.ticket})')
 assert.equal(s.medals,1)
 assert.ok([3,4,8].every(k=>s.team.includes(k)))
 assert.equal(s.ticket,crossFirst)
}
const referenceLog=async()=>readFile(expectedSave+'.fixture-log','utf8').then(s=>s.trim().split('\n'),e=>{
 if(e.code==='ENOENT')return []
 throw e
})
async function referenceGuide(p){
 await p.button('gm')
 await p.choose('referenceShelf')
 await p.wait("shelf?.loaded")
}
async function refNumber(p,value){
 await p.eval(`$('refNumber').value=${JSON.stringify(String(value))};$('refNumber').dispatchEvent(new Event('input',{bubbles:true}))`)
 await p.click('#refForm button')
}
async function sail(p,id,to){
 await stopAt(p,id,'boarding')
 await p.choose('boardFerry')
 await p.wait(`map.id===${JSON.stringify(to)} && !crossing`)
}
async function referenceManage(guide){
 const count=(await referenceLog()).length
 await guide.click('#refNumber')
 await guide.send('Input.insertText',{text:'1234'})
 assert.equal(await guide.eval("$('refNumber').value"),'1234','Digit entry silently truncated a number.')
 await guide.click('#refForm button')
 await guide.wait("$('refNumber').getAttribute('aria-invalid')==='true'")
 for(const key of ['bongo','sprig']){
  await guide.eval(`$('refFriend').value=${JSON.stringify(key)};$('refFriend').dispatchEvent(new Event('change',{bubbles:true}))`)
  assert.equal(await guide.eval('shelf.friend'),key)
 }
 assert.equal(await guide.eval('shelf.saved.sprig.name'),'river-notes')
 await guide.choose('refRemove');await guide.choose('refCancel')
 assert.equal(await guide.eval('shelf.saved.sprig.name'),'river-notes')
 await guide.choose('refRemove');await guide.choose('refConfirm')
 await guide.wait("!shelf.saved.sprig && !shelf.pending")
 await refNumber(guide,9)
 await guide.wait("shelf.preview?.record.name==='river-revision' && shelf.cached")
 await guide.choose('refClear');await guide.choose('refConfirm')
 await guide.wait("!shelf.preview && !shelf.online && !shelf.pending")
 await refNumber(guide,9)
 await guide.wait("$('refStatus').textContent.includes('No local preview')")
 assert.equal((await referenceLog()).length,count)
}
async function referenceSession(){
 const guide=await create(1366,900),child=await create(390,844,true)
 await login(guide,'Rowan')
 await guide.wait("modal==='people'")
 const code=await guide.eval('state.code')
 await close(guide)
 await child.send('Page.reload',{ignoreCache:true})
 await child.wait("world?.started && !$('enter').disabled")
 await login(child,'Wren',code)
 const childKey=await child.eval('key'),guideKey=await guide.eval('key')
 const endpoint=base+'references.php'
 const ref=async(key,action)=>fetch(endpoint,{method:'POST',
  headers:{'Content-Type':'application/json','X-Player':key},body:JSON.stringify(action)})
 assert.equal((await ref('',{cmd:'status'})).status,401)
 assert.equal((await ref(childKey,{cmd:'status'})).status,403)
 await child.eval('speechSynthesis.getVoices=()=>[]')
 await child.button('heart')
 await child.wait("$('heading').textContent.includes('1 / 10')")
 assert.equal(await child.eval("document.querySelector('[data-friend=wick] [data-habitat]').textContent"),'Across the water')
 assert.ok(await child.eval("[...document.querySelectorAll('[data-do^=readFriend]')].every(b=>b.hidden)"))
 await assert.rejects(access(expectedSave+'.references.sqlite3'),{code:'ENOENT'})
 await child.eval(`window.friendProbe=$('sheet').querySelector('[data-do="lead:1"]');friendProbe.focus();
 $('shade').scrollTop=83;window.friendScroll=$('shade').scrollTop;window.friendHeading=$('heading')`)
 for(let step=0;step<3;step++){
  const id=await guide.eval('goal()')
  await guide.button('book');await guide.choose('go:'+id)
  await guide.wait("modal==='quest'")
  if(step===2)for(let i=0;i<3;i++)await guide.choose('tap')
  await guide.choose(['quest:yes','quest:Sing','ring'][step])
  await guide.wait(`state.step===${step+1} && $('shade').hidden`)
 }
 await child.wait("$('heading').textContent.includes('2 / 10')")
 await child.wait("document.querySelector('[data-friend=bongo]').textContent.includes('Party gift from Red log')")
 assert.equal(await child.eval("$('heading')===friendHeading && document.activeElement===friendProbe && $('shade').scrollTop===friendScroll"),true)
 await sail(guide,'bell_ferry','reedcross')
 await child.wait("document.querySelector('[data-friend=wick] [data-habitat]').textContent==='Firefly Boardwalk'")
 assert.equal(await child.eval("$('heading')===friendHeading && document.activeElement===friendProbe && $('shade').scrollTop===friendScroll"),true)
 await child.eval("reader=()=>({localService:true});speakLocal=text=>{window.selectedReading=text};refreshFieldGuide()")
 await child.choose('readFriend:cinder')
 assert.match(await child.eval('selectedReading'),/^Cinder\. Fire\./)
 assert.doesNotMatch(await child.eval('selectedReading'),/Bongo|PokéAPI/)
 await close(child)
 await sail(child,'bell_ferry','reedcross')
 await stopAt(child,'net_sign','lantern')
 await child.choose('lantern:read');await child.wait('state.lantern.stage===2');await close(child)
 await child.button('map');await child.choose('atlas:region');await child.choose('toMap:boardwalk')
 await child.wait("map.id==='boardwalk' && !journey")
 await child.eval("go({map:'boardwalk',x:24,y:16},false)")
 await child.wait("!journey && me().x===24 && me().y===16")
 const guard=await ref(guideKey,{cmd:'status'})
 assert.equal(guard.headers.get('X-Poketop-Test-Fixture'),'reference-v1','Use the isolated fixture host before enabling access.')
 assert.equal((await guard.json()).online,false)
 await referenceGuide(guide)
 await guide.choose('refToggle')
 await guide.wait("shelf.online && !shelf.pending")
 assert.deepEqual(await referenceLog(),[])
 await guide.click('#refNumber')
 await guide.send('Input.insertText',{text:'9'})
 await guide.click('#refForm button')
 await guide.wait("shelf.pending?.cmd==='lookup'")
 await child.button('interact')
 if(await child.eval("modal==='here'"))await child.choose('visit:enter_lamphut')
 await child.wait("map.id==='lamphut'")
 await stopAt(child,'lamps','lantern')
 for(const i of [2,3,4])await child.choose('lamp:'+i)
 await child.choose('checkLamps')
 await child.wait('state.lantern.stage===3')
 assert.equal(await guide.eval("shelf.pending?.cmd"),'lookup')
 await guide.wait("state.lantern.stage===3 && shelf.preview?.record.name==='river-notes'")
 assert.deepEqual(await referenceLog(),['https://pokeapi.co/api/v2/pokemon/9/'])
 assert.match(await guide.eval("$('refPreview').textContent"),/3glint10glint12ripple/)
 // Compare versions and ask the parent-only arithmetic question while the child's sheet stays independent.
 await guide.choose('refGroup:yellow')
 assert.match(await guide.eval("$('refPreview').textContent"),/0hum8ripple/)
 await guide.choose('refQuestion');await guide.choose('refAnswer')
 assert.match(await guide.eval("$('refQuestion').textContent"),/2 friends out of 10.*8 friends are still hiding/)
 await guide.capture('reference-comparison')
 await guide.choose('refSave')
 assert.match(await guide.eval("$('refConfirm').textContent"),/#9 river-notes.*Sprig/)
 await guide.choose('refConfirm')
 await guide.wait("shelf.saved.sprig?.name==='river-notes'")
 assert.equal((await referenceLog()).length,1)
 await guide.choose('refRefresh:9')
 await guide.wait("shelf.preview?.record.name==='river-revision'")
 assert.equal(await guide.eval('shelf.saved.sprig.name'),'river-notes')
 await guide.choose('refSave');await guide.choose('refCancel')
 assert.equal(await guide.eval('shelf.saved.sprig.name'),'river-notes')
 await refNumber(guide,10)
 await guide.wait("shelf.preview?.record.id===10")
 await guide.resize(320,700,true)
 assert.equal(await guide.eval("$('sheet').scrollWidth<=$('sheet').clientWidth+1"),true)
 await guide.choose('refToggle')
 await guide.wait("!shelf.online && !shelf.pending")
 await guide.choose('refBack')
 await guide.wait("modal==='gm' && document.activeElement.dataset.do==='referenceShelf'")
 await close(guide)
 await guide.button('profile');await guide.choose('logout')
 await guide.wait("!$('welcome').hidden && !$('enter').disabled")
 await login(guide,'Rowan')
 await referenceGuide(guide)
 assert.equal(await guide.eval("shelf.saved.sprig.name"),'river-notes')
 assert.equal(await guide.eval("shelf.online"),false)
 assert.equal((await referenceLog()).length,3)
 await guide.resize(820,1020,true)
 await guide.capture('reference-offline')
 const publicWorld=await fetch(base+'api.php?world=1').then(r=>r.json())
 assert.equal(publicWorld.species.length,10)
 for(const publicData of [publicWorld,await guide.eval('state'),await child.eval('state')]){
  assert.doesNotMatch(JSON.stringify(publicData),/river-notes|river-revision|pokeapi\.co/)
 }
 assert.ok(await child.eval("!state.players[0].firstMeetings && !!me().firstMeetings.bongo"))
 await child.choose('lantern:nest')
 await child.wait('state.lantern.stamp');await close(child)
 await mapTo(child,'exit_lamphut','boardwalk')
 await stopAt(child,'wick','wild')
 await child.choose('start:wick')
 await child.wait("modal==='battle'")
 while(await child.eval('!!me().battle')){
  const move=await child.eval('me().battle.hp-me().battle.damage')
  const token=await child.eval('me().battle.token')
  await child.choose('hit:'+move)
  await child.wait(`!me().battle||me().battle.token!==${JSON.stringify(token)}`)
 }
 await child.wait("modal==='reward'");await close(child);await child.button('heart')
 await child.choose('lead:9')
 await child.wait("modal==='heart' && me().lead===9")
 assert.ok(await child.eval("document.querySelector('[data-friend=wick]').textContent.includes('Befriended at Firefly Boardwalk')"))
 await child.capture('child-friends')
 await close(child)
 await child.button('bag');await child.choose('go:shop')
 await child.wait("modal==='boarding' && map.id==='reedcross'")
 await child.choose('boardFerry')
 await child.wait("map.id==='pantry' && modal==='shop'")
 assert.equal((await referenceLog()).length,3)
 assert.equal(await child.eval("!!document.querySelector('[data-do=referenceShelf]')"),false)
 await referenceManage(guide)
}
async function referenceLive(){
 const p=await create(1366,900)
 await login(p,'Live verifier')
 await p.wait("modal==='people'");await close(p)
 await referenceGuide(p)
 assert.ok(await p.eval('shelf.available && !shelf.online'))
 await p.choose('refToggle');await p.wait('shelf.online && !shelf.pending')
 await refNumber(p,9);await p.wait('!shelf.pending')
 const outcome=await p.eval("shelf.preview?{name:shelf.preview.record.name,source:shelf.preview.record.source,groups:Object.keys(shelf.preview.record.groups)}:{error:shelf.status}")
 await p.choose('refToggle');await p.wait('!shelf.online && !shelf.pending')
 console.log('LIVE deliberate lookup outcome',JSON.stringify(outcome))
}
await mkdir(output,{recursive:true})
try{
 const diagnostic=await fetch(base+'check.php').then(r=>r.text())
 assert.ok(diagnostic.includes('One test explorer entered Scout Lodge'))
 assert.ok(diagnostic.includes('One test explorer sailed to Lanternfen'))
 assert.ok(diagnostic.includes('Save file<br>'+expectedSave+'</small>'),'The host must be configured with the disposable test save.')
 assert.equal((await fetch(base+'api.php?world=1').then(r=>r.json())).started,false,'Use a fresh, disposable save.')
 assert.equal((await fetch(base+'tests/browser.php')).status,404)
 assert.equal((await fetch(base+'tests/lantern-cases.php')).status,404)
 assert.equal((await fetch(base+'tests/regression.php')).status,404)
 if(campaignMode==='reference'||campaignMode==='reference-live'){
  assert.equal((await fetch(base+'tests/reference-fixtures.php')).status,404)
  assert.equal((await fetch(base+'tests/reference-browser-fixture.php')).status,404)
  assert.equal((await fetch(base+'tests/references.php')).status,404)
  if(campaignMode==='reference'){
   await referenceSession()
   assert.deepEqual(issues,[])
   console.log('PASS private reference shelf and live Friends updates, overlapped hut puzzle, offline sign-in, Wick and ferry return')
  }else await referenceLive()
 }else if(campaignMode){
  assert.ok(['campaign-before','campaign-after'].includes(campaignMode))
  const test=await create(1366,900)
  await login(test,'Mae Tester')
  await test.wait("modal==='people'")
  await close(test)
  await playMossbank(test,campaignMode==='campaign-after')
  assert.deepEqual(issues,[])
  console.log('PASS original campaign and Sol’s crates '+(campaignMode==='campaign-before'?'before crossing':'after a ferry round trip'))
 }else{
 const parent=await create(1366,900), family=await create(390,844,true)
 // Load the new-player form again after the guide creates the table.
 await login(parent,'Rowan')
 await parent.wait("modal==='people'")
 const code=await parent.eval('state.code')
 await close(parent)
 await family.send('Page.reload',{ignoreCache:true})
 await pause(300)
 await family.wait("world?.started && !$('enter').disabled")
 await login(family,'Wren',code)
 assert.equal(await parent.eval('sessionStorage.getItem(sessionName)===null'),false)
 assert.notEqual(await parent.eval('key'),await family.eval('key'))
 await family.button('bag');await family.choose('go:well');await family.wait("modal==='spring'")
 await close(family)
 await parent.button('map');await parent.choose('go:well');await parent.wait("modal==='spring'");await close(parent)
 await parent.button('people')
 await mapTo(family,'enter_music','music')
 await parent.wait("$('sheet').textContent.includes('Music Room')")
 await close(parent);await parent.button('map')
 assert.equal(await parent.eval("map.id"),'mossbank')
 assert.equal(await parent.eval("Boolean(sprites[1])"),false)
 assert.equal(await family.eval("Boolean(sprites[0])"),false)
 assert.equal(await family.eval("free(sprites[1].fx,sprites[1].fy)"),true)
 await family.wait("!!viewport && viewport.y>0")
 await family.capture('music-room-phone')
 const initial=await family.eval('[me().x,me().y]')
 await family.pointer(2,145)
 await pause(300)
 assert.deepEqual(await family.eval('[me().x,me().y]'),initial)
 await family.click('[data-dir="E"]')
 await family.wait('[me().x,me().y][0]>'+initial[0])
 await family.reload()
 assert.equal(await family.eval('map.id'),'music')
 await family.wait('free(sprites[1].fx,sprites[1].fy)')
 await family.resize(820,1050,true)
 await family.capture('music-room-tablet')
 await family.resize(390,844,true)
 await family.button('zoomin')
 const scale=await family.eval('viewport.scale')
 await family.button('zoomout')
 assert.ok(await family.eval('viewport.scale')<scale)
 await family.click('[data-dir="S"]')
 await family.wait("me().y===map.height-2")
 await family.key('ArrowDown','keyDown')
 const doorPoint=await family.eval(`(()=>{const d=map.doors[0],r=canvas.getBoundingClientRect();return [r.x+(viewport.x+(d.x*tile+12-camera.x)*viewport.scale)*r.width/canvas.width,r.y+(viewport.y+(d.y*tile+12-camera.y)*viewport.scale)*r.height/canvas.height]})()`)
 await family.pointer(...doorPoint)
 await family.wait("map.id==='mossbank'",'tap on visible interior exit')
 await family.send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown',windowsVirtualKeyCode:40,autoRepeat:true})
 await family.wait("!held && me().x===27 && me().y===15")
 await family.key('ArrowDown','keyUp')
 await parent.wait("$('mapParty').textContent.includes('Wren · Mossbank')")
 await close(parent);await parent.button('people');await parent.choose('follow:1')
 await parent.wait('!journey')
 await mapTo(family,'enter_music','music')
 await stopAt(family,'leader')
 await family.choose('side:begin')
 await family.wait('state.music.stage===1')
 await close(family)
 await family.button('book')
 await mapTo(parent,'enter_library','library')
 await parent.capture('seed-library')
 await stopAt(parent,'books')
 await parent.choose('side:oak-leaf')
 await parent.wait("$('hint').textContent.includes('Red Leaf')")
 await parent.choose('side:red-leaf')
 await family.wait("$('sheet').textContent.includes('Tap the drum. Then ring the bell.') && $('sheet').textContent.includes('Rowan found')")
 await close(family);await close(parent)
 await family.button('book');await family.choose('go:rhythm')
 await family.wait("map.id==='workshop' && modal==='side'",'automatic two-door journal route')
 await close(family)
 await family.capture('drum-workshop')
 await stopAt(family,'rhythm')
 await family.choose('workDemo')
 await family.wait("$('beatCount').textContent.includes('2 from Tern')")
 await family.choose('workTap');await family.choose('workReset')
 await family.wait("$('beatCount').textContent.includes('0 from you')")
 for(let i=1;i<=3;i++){
  await family.choose('workTap')
  await family.wait(`$('beatCount').textContent.includes('${i} from you')`)
 }
 await family.choose('workFinish')
 await family.wait('state.music.stage===3')
 await close(family)
 await family.button('book');await family.choose('go:drum')
 await family.wait("map.id==='music' && modal==='side'")
 await family.choose('instrument:drum')
 await family.wait("state.music.stage===4 && $('shade').hidden")
 await stopAt(family,'bell')
 await family.choose('instrument:bell')
 await family.wait("state.music.stamp && !$('song').hidden")
 await parent.wait("state.music.stamp && !$('song').hidden")
 assert.equal(await parent.eval('audio.state'),'running')
 assert.equal(await family.eval('audio.state'),'running')
 await family.reload()
 await family.wait("map.id==='music' && state.music.stamp")
 await family.button('bag');await family.choose('go:shop')
 await family.wait("map.id==='pantry' && modal==='shop'")
 await family.choose('buy:3')
 await family.wait('me().coins===3')
 await family.capture('pips-pantry')
 await parent.button('people')
 await parent.wait("$('sheet').textContent.includes('Pantry')")
 await parent.choose('follow:1')
 await parent.wait("map.id==='pantry' && !journey")
 assert.equal(await parent.eval('!!sprites[1]'),true)
 await parent.resize(1366,900)
 await parent.capture('pips-pantry-desktop')
 // Cancel an active route using Escape and walk with the keyboard indoors.
 await parent.button('map');await parent.choose('go:exit_pantry')
 await parent.key('Escape','keyDown');await parent.key('Escape','keyUp')
 await parent.wait("!journey && route.length===0 && target===null")
 if(await parent.eval("map.id==='pantry'"))await mapTo(parent,'exit_pantry','mossbank')
 await parent.button('map');await parent.choose('go:enter_lodge')
 await parent.wait("map.id==='lodge'")
 await parent.capture('scout-lodge')
 const before=await parent.eval('me().x')
 await parent.key('ArrowRight','keyDown');await pause(280);await parent.key('ArrowRight','keyUp')
 await parent.wait('me().x>'+before)
 await parent.wait('!held')
 await parent.button('map');await parent.choose('go:exit_lodge')
 await parent.wait("map.id==='mossbank'")
 await mapTo(parent,'enter_boats','boats')
 await parent.capture('boat-house')
 await stopAt(parent,'cargo','practice')
 for(const s of [3,4,5]){
  await parent.choose('practiceSplit:'+s)
  await parent.wait("$('hint').textContent.includes('All eight boxes fit')")
 }
 await close(parent)
 parent.info.offline=true
 await parent.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
 await parent.wait('!connected')
 await parent.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
 await parent.wait("connected && map.id==='boats'")
 parent.info.offline=false
 await family.resize(844,390,true)
 assert.ok(await family.eval('scene.width>0 && scene.height>0 && viewport.scale>.95'))
 await family.capture('pips-pantry-landscape')
 await family.button('sound')
 assert.equal(await family.eval('enabled'),false)
 await family.reload()
 await family.wait("!enabled && map.id==='pantry'")
 // Start the crossing with the guide in a cottage and a fresh atlas.
 await family.resize(390,844,true)
 await parent.button('map');await parent.choose('atlas:region');await parent.choose('toMap:library')
 await parent.wait("map.id==='library' && !journey")
 await parent.button('map');await parent.choose('atlas:world')
 await parent.wait("$('atlasContent').textContent.includes('A boat waits by the river')")
 await family.button('map');await family.choose('atlas:region');await family.choose('toMap:mossbank')
 await family.wait("map.id==='mossbank' && !journey")
 await stopAt(family,'ferry','sol')
 await family.choose('readTicket')
 await family.wait("state.discoveries.ticket && $('heading').textContent==='Bell Ferry ticket'")
 await parent.wait("$('atlasContent').textContent.includes('landing in the fog')")
 await family.choose('go:bell_ferry')
 await family.wait("modal==='boarding'")
 await family.choose('boardFerry')
 await family.wait("map.id==='reedcross'")
 if(await family.eval("!$('crossing').hidden"))await family.button('skipCrossing')
 await family.wait('!crossing')
 await parent.wait("map.id==='library' && $('atlasContent').textContent.includes('Lanternfen')")
 assert.equal(await parent.eval("!!sprites[1]"),false)
 await parent.capture('bellwater-atlas')
 await close(parent)
 await parent.button('book');await parent.choose('setTrack:lantern')
 assert.equal(await parent.eval('tracking()'),'lantern')
 assert.equal(await family.eval('tracking()'),'main')
 await close(parent);await parent.button('map');await parent.choose('atlas:world')
 await family.button('map');await family.choose('atlas:world')
 assert.ok(await family.eval("$('atlasArt').getBoundingClientRect().width<=390"))
 await family.capture('bellwater-phone')
 await close(family)
 await family.resize(820,1050,true)
 await stopAt(family,'nella','lantern')
 await close(family)
 await family.button('zoomout');await family.button('zoomout')
 await family.capture('reedcross-dock')
 await stopAt(family,'bell_sign','lantern')
 await family.choose('lantern:read')
 await family.wait("$('hint').textContent.includes('net')")
 await close(family)
 await stopAt(family,'net_sign','lantern')
 await family.choose('lantern:read')
 await family.wait("state.discoveries.reedcross && $('region').textContent==='Reedcross Landing'")
 await parent.wait("$('mapParty').textContent.includes('Wren · Reedcross Landing')")
 await close(family)
 await family.button('map');await family.choose('atlas:region');await family.choose('toMap:lamphut')
 await family.wait("map.id==='lamphut' && !journey")
 await family.reload()
 await family.wait("map.id==='lamphut'")
 await close(parent)
 await parent.button('people');await parent.choose('follow:1')
 await parent.wait("modal==='boarding' && map.id==='mossbank'")
 await parent.choose('close')
 await parent.wait("!journey && !pendingBoard && map.id==='mossbank'")
 await parent.button('people');await parent.choose('follow:1')
 await parent.wait("modal==='boarding'")
 await parent.choose('boardFerry')
 await parent.wait("map.id==='reedcross'")
 await family.click('[data-dir="E"]')
 await family.click('[data-dir="E"]')
 await parent.wait("map.id==='lamphut' && !journey && dist(me(),state.players[1])<=1",'Find a moving explorer across three transitions')
 assert.equal(await parent.eval("!!sprites[1]"),true)
 await family.resize(390,844,true)
 await family.eval("speechSynthesis.getVoices=()=>[]")
 await stopAt(family,'lamps','lantern')
 assert.equal(await family.eval("!!$('sheet').querySelector('[data-do=read]')"),false)
 await family.choose('lamp:2');await family.choose('lamp:3')
 await family.choose('checkLamps')
 await family.wait("$('hint').textContent.includes('three')")
 await family.choose('undoLamp')
 await family.wait("$('lampCount').textContent.includes('1 from you')")
 await family.choose('resetLamps')
 await family.wait("$('lampCount').textContent.includes('0 from you')")
 await family.capture('lamp-keeper-puzzle')
 for(const i of [2,3,4])await family.choose('lamp:'+i)
 await family.choose('checkLamps')
 await family.wait("state.lantern.stage===3")
 await parent.button('book')
 await family.choose('lantern:nest')
 await family.wait("state.lantern.stamp && (audio===null || audio.state!=='running')")
 await parent.wait("$('lanternJournal').textContent.includes('Wren chose the snail nest')")
 await family.capture('lanternfen-ending')
 await family.reload()
 await family.wait("map.id==='lamphut' && state.lantern.dedication==='nest'")
 await family.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 assert.equal(await family.eval('reduced.matches'),true)
 await family.button('map');await family.choose('atlas:region');await family.choose('toMap:boardwalk')
 await family.wait("map.id==='boardwalk' && !journey")
 await stopAt(family,'wick','wild')
 await family.choose('start:wick')
 await family.wait("modal==='battle'")
 while(await family.eval('!!me().battle')){
  const answer=await family.eval('me().battle.hp-me().battle.damage')
  const token=await family.eval('me().battle.token')
  await family.choose('hit:'+answer)
  await family.wait(`!me().battle||me().battle.token!==${JSON.stringify(token)}`)
 }
 await family.wait("modal==='reward'")
 await family.choose('lead:9')
 await family.wait("me().lead===9 && me().firstMeetings.wick.map==='boardwalk'")
 await family.button('heart')
 await family.wait("$('sheet').textContent.includes('Befriended at Firefly Boardwalk')")
 await close(family)
 await family.capture('wick-boardwalk')
 await close(parent)
 await parent.button('bag');await parent.choose('go:shop')
 await parent.wait("map.id==='boardwalk' && target==='light_to_dock'",'the shorter route from the hut')
 await parent.wait("map.id==='reedcross' && modal==='boarding'")
 // The server commits this ferry action before the response is delivered to the client.
 await parent.eval(`window.poketopFetch=window.fetch;
 window.fetch=(url,options)=>{const p=poketopFetch(url,options);
 if(JSON.parse(options?.body||'{}').cmd==='door')return p.then(response=>new Promise(resolve=>{window.releaseDoor=()=>resolve(response)}));
 return p}`)
 await parent.choose('boardFerry')
 await parent.wait("typeof releaseDoor==='function'")
 await parent.key('Escape','keyDown');await parent.key('Escape','keyUp')
 await parent.eval('window.fetch=window.poketopFetch;releaseDoor()')
 await parent.wait("map.id==='mossbank' && !busy && !crossing")
 assert.equal(await parent.eval('!!journey||route.length>0'),false)
 await parent.button('bag');await parent.choose('go:shop')
 await parent.wait("map.id==='pantry' && modal==='shop'")
 await close(parent)
 assert.deepEqual(issues,[])
 console.log('PASS baseline browser coverage plus ferry consent, stalled-response cancellation, live atlas, moving Find, hut reconnect, lantern ending, Wick, reduced motion, silent play and the shortcut home')
 }
} catch(error){
 console.error(issues,badResponses)
 throw error
} finally {
 for(const browserContextId of contexts)await cdp('Target.disposeBrowserContext',{browserContextId})
 ws.close()
}
JS;

$child=proc_open(array_merge(['node','--input-type=module','-'],array_slice($argv,1)),
    [0=>['pipe','r'],1=>STDOUT,2=>STDERR],$pipes);
if(!is_resource($child)) exit(2);
fwrite($pipes[0],$javascript);
fclose($pipes[0]);
exit(proc_close($child));
