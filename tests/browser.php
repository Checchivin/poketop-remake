<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }
if(count($argv)<3){
    fwrite(STDERR,"Usage: php tests/browser.php LOCAL_URL TEMP_SAVE [SCREENSHOTS_DIR] [CHROME_DEBUG_PORT]\n");
    exit(2);
}
$javascript=<<<'JS'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const [base,expectedSave,output='docs/screenshots',port='18921']=process.argv.slice(2)
assert.ok(base&&expectedSave,'Pass the local game URL and disposable save path.')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname)&&base.endsWith('/'),'A loopback game URL with a trailing slash is required.')
const debug='http://127.0.0.1:'+port
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const browserInfo=await fetch(debug+'/json/version').then(r=>r.json())
const ws=new WebSocket(browserInfo.webSocketDebuggerUrl)
await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
let count=0
const pending=new Map(),issues=[]
const infoBySession=new Map(),contexts=[]
ws.onmessage=event=>{
 const m=JSON.parse(event.data)
 if(m.id){
  const {resolve,reject}=pending.get(m.id)
  pending.delete(m.id)
  if(m.error)reject(new Error(JSON.stringify(m.error)))
  else resolve(m.result)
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
  pending.set(id,{resolve,reject})
  ws.send(JSON.stringify({id,method,params,sessionId}))
 })
}
async function create(width,height,touch=false){
 const {browserContextId}=await cdp('Target.createBrowserContext')
 contexts.push(browserContextId)
 const {targetId}=await cdp('Target.createTarget',{url:'about:blank',browserContextId,width,height})
 const {sessionId}=await cdp('Target.attachToTarget',{targetId,flatten:true})
 const send=(method,params)=>cdp(method,params,sessionId)
 const info={offline:false}
 infoBySession.set(sessionId,info)
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');await send('Network.enable')
 const resize=async(width,height,touch=false)=>{
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch})
  await send('Emulation.setTouchEmulationEnabled',{enabled:touch})
 }
 await resize(width,height,touch)
 const evalIn=async expression=>{
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
  return r.result.value
 }
 const wait=async(expr,label=expr,timeout=22000)=>{
  const start=Date.now()
  while(Date.now()-start<timeout){
   try{if(await evalIn(expr))return}catch(e){if(!String(e).includes('not defined'))throw e}
   await pause(95)
  }
  throw new Error('Timed out: '+label+' '+JSON.stringify(await evalIn(`typeof state==='undefined'||!state?null:{map:map.id,me:me(),phase:state.music.stage,modal,route:route.length,journey,notice:$('toast').textContent}`)))
 }
 async function pointer(x,y,isTouch=touch){
  if(isTouch){
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1})
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})
  }
 }
 async function click(selector){
  const point=await evalIn(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||!e.getClientRects().length)throw new Error('Button unavailable: '+${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`)
  await pointer(...point)
 }
 const button=action=>click(`[data-do="${action}"]`)
 const choose=action=>click(`#sheet [data-do="${action}"]`)
 async function key(key,type){await send('Input.dispatchKeyEvent',{type,key,windowsVirtualKeyCode:{ArrowRight:39,ArrowLeft:37,ArrowUp:38,ArrowDown:40,Escape:27,m:77}[key]})}
 async function reload(){await send('Page.reload',{ignoreCache:true});await pause(280);await wait('!!state')}
 async function capture(name){
  await wait("$('arrival').hidden")
  await pause(180)
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
  await writeFile(output+'/'+name+'.png',Buffer.from(shot.data,'base64'))
 }
 await send('Page.navigate',{url:base})
 await wait("!$('enter').disabled")
 return {send,resize,eval:evalIn,wait,click,button,choose,pointer,key,reload,capture,info}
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
await mkdir(output,{recursive:true})
try{
 const diagnostic=await fetch(base+'check.php').then(r=>r.text())
 assert.ok(diagnostic.includes('One test explorer entered Scout Lodge'))
 assert.ok(diagnostic.includes('Save file<br>'+expectedSave+'</small>'),'The host must be configured with the disposable test save.')
 assert.equal((await fetch(base+'api.php?world=1').then(r=>r.json())).started,false,'Use a fresh, disposable save.')
 assert.equal((await fetch(base+'tests/browser.php')).status,404)
 assert.equal((await fetch(base+'tests/regression.php')).status,404)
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
 assert.deepEqual(issues,[])
 console.log('PASS XAMPP non-root path, local check, test web guard, two isolated browser contexts, co-op story and shared tune, roster and Find, room refresh, touch pad and canvas exit, keyboard cancellation, zoom and viewports, purchases, cargo splits and reconnect')
} catch(error){
 console.error(issues)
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
