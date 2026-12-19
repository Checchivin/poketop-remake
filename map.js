const $=id=>document.getElementById(id)
const canvas=$('land'),ctx=canvas.getContext('2d')
const scene=document.createElement('canvas'),g=scene.getContext('2d')
const sceneryCache=new Map()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let world,map,bg,state,zoom=0,camera={x:0,y:0},viewport
let sprites={},route=[],target=null,journey=null,held='',queuedDirection='',lastStep=0,walking=false,focusId=null
let transitionAt=0
const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]}
const me=()=>state.players[state.me]
const dist=(p,o)=>p.map&&o.map&&p.map!==o.map?Infinity:Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))
const objects=(id=map.id)=>world.maps[id].objects.concat(world.maps[id].doors,(state?.extras||[]).filter(o=>o.map===id))
function unlocked(key){
 if(key==='lantern')return Boolean(state?.lantern.stamp)
 if(key==='briarwood_arch')return Boolean(state?.briarwood.stamp)
 return key==='briarwood_bridge'&&Boolean(state?.briarwood.stamp)&&state.briarwood.choice==='stream'
}
const travelKey=()=>Object.values(world.tileUnlocks).map(k=>Number(unlocked(k))).join('')
const usable=o=>!o.unlock||unlocked(o.unlock)
const active=()=>objects().filter(o=>usable(o)&&(!o.show||o.show===state?.briarwood.choice)&&(o.kind!=='letter'||state?.lantern.stamp)&&
 (o.kind!=='wild'||!state||!me().met.includes(o.id)))
const byId=id=>active().find(o=>o.id===id)
const anywhere=id=>Object.keys(world.maps).flatMap(id=>objects(id)).find(o=>o.id===id)
const goal=()=>world.quests[state.step][2]
const mapName=id=>{
 const m=world.maps[id]
 return m.nameDiscovery&&!state?.discoveries[m.nameDiscovery]?m.unreadName:m.name
}
const free=(x,y,id=map.id)=>{
 const tile=world.maps[id].grid[y]?.[x]||'#'
 return '.,-=res+'.includes(tile)||unlocked(world.tileUnlocks[tile])
}
const navCache=new Map()
function navTree(origin){
 const id=origin.map??map.id
 const key=[id,origin.x,origin.y,travelKey()].join('/')
 if(navCache.has(key))return navCache.get(key)
 const start={x:origin.x,y:origin.y,length:0,prev:null}
 const nodes=new Map([[origin.x+','+origin.y,start]]),queue=[start]
 for(let head=0;head<queue.length;head++){
  const p=queue[head]
  for(const [dir,[dx,dy]] of Object.entries(vectors)){
   const x=p.x+dx,y=p.y+dy,key=x+','+y
   if(!free(x,y,id)||nodes.has(key))continue
   const next={x,y,dir,length:p.length+1,prev:p}
   nodes.set(key,next);queue.push(next)
  }
 }
 if(navCache.size>=24)navCache.delete(navCache.keys().next().value)
 navCache.set(key,nodes)
 return nodes
}
function pathEnd(origin,point,adjacent){
 if(dist(origin,point)===Infinity)return null
 const nodes=navTree(origin),r=adjacent?1:0
 let best=null
 for(let y=point.y-r;y<=point.y+r;y++)for(let x=point.x-r;x<=point.x+r;x++){
  const node=nodes.get(x+','+y)
  if(node&&(!best||node.length<best.length))best=node
 }
 return best
}
function pathSteps(node){
 const path=[]
 for(let p=node;p.prev;p=p.prev)path.push({x:p.x,y:p.y,dir:p.dir})
 return path.reverse()
}
function findPath(origin,point,adjacent=false){
 const end=pathEnd(origin,point,adjacent)
 return end?pathSteps(end):null
}
// Search arrival tiles so two links between the same pair of maps can have different walking costs.
function routeLeg(origin,point,adjacent){
 if(!point)return null
 if(!point.map||origin.map===point.map){
  const path=findPath(origin,point,adjacent)
  return path?{path,door:null}:null
 }
 const pending=[{at:origin,cost:0,first:null}]
 const bestAt=new Map()
 let result=null,best=Infinity
 while(pending.length){
  pending.sort((a,b)=>b.cost-a.cost)
  const {at,cost,first}=pending.pop()
  const key=at.map+'/'+at.x+','+at.y
  if(cost>=best||cost>=(bestAt.get(key)??Infinity))continue
  bestAt.set(key,cost)
  if(at.map===point.map){
   const end=pathEnd(at,point,adjacent)
   if(end&&cost+end.length<best){best=cost+end.length;result=first}
  }
  for(const door of world.maps[at.map].doors.filter(usable)){
   const end=pathEnd(at,door,true)
   if(!end)continue
   const [x,y]=door.land
   pending.push({at:{map:door.to,x,y},cost:cost+end.length+(door.mode==='ferry'?5:2),
    first:first||{path:pathSteps(end),door}})
  }
 }
 return result
}
let markerCache
function nextDoor(point){
 if(!point?.map||point.map===map.id)return null
 const p=me()
 const key=[p.map,p.x,p.y,point.map,point.x,point.y,travelKey()].join('/')
 if(markerCache?.key!==key)markerCache={key,door:routeLeg(p,point,true)?.door||null}
 return markerCache.door
}
function selectMap(id){
 map=world.maps[id]
 canvas.setAttribute('aria-label',mapName(id)+'. Tap a floor or path to walk, or use the arrow keys.')
 if(!sceneryCache.has(id))sceneryCache.set(id,map.theme==='outdoors'?scenery(map):map.type==='interior'?roomScenery(map):forestThemes.includes(map.theme)?forestScenery(map):marshScenery(map))
 bg=sceneryCache.get(id)
 sprites={}
 camera={x:0,y:0}
 transitionAt=performance.now()
 resize()
}
function resize(){
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const width=canvas.clientWidth,height=canvas.clientHeight,indoors=map.type==='interior'
 const wide=indoors&&height<440&&width>=height*1.65
 const compact=matchMedia('(max-width:940px),(max-height:590px)').matches
 const notice=Boolean(state?.gmNote),group=Boolean(state?.check)
 const controls=compact?(notice&&group?150:group||notice?105:52):(notice&&group?121:group||notice?63:16)
 const top=indoors?(wide?14:Math.min(controls,Math.round(height*.34))):0
 const bottom=indoors?(wide?10:compact?110:94):0
 const available=Math.max(60,height-top-bottom)
 const availableWidth=wide?width-Math.min(320,width*.43):width
 const base=width<600?1.95:width<960?2.45:3
 const fit=Math.min((availableWidth-18)/bg.width,(available-8)/bg.height,base)
 const cssScale=indoors?fit*1.18**zoom:Math.max(1.25,Math.min(5,base+zoom*.5))
 const scale=cssScale*dpr
 canvas.width=Math.round(width*dpr)
 canvas.height=Math.round(height*dpr)
 ctx.imageSmoothingEnabled=false
 scene.width=Math.max(1,Math.min(bg.width,Math.floor(availableWidth/cssScale)))
 scene.height=Math.max(1,Math.min(bg.height,Math.floor(available/cssScale)))
 viewport={scale,x:Math.round((canvas.width-scene.width*scale)/2),
  y:Math.round(dpr*top+(available*dpr-scene.height*scale)/2)}
 if(state)hud()
}
function updateSprites(){
 const now=performance.now()
 for(const q of state.players){
  if(q.map!==map.id){delete sprites[q.id];continue}
  const s=sprites[q.id]
  if(!s||Math.abs(s.x-q.x)+Math.abs(s.y-q.y)>1){
   const behind=vectors[q.face]||vectors.S
   const fx=q.x-behind[0],fy=q.y-behind[1]
   const safe=free(fx,fy)
   sprites[q.id]={x:q.x,y:q.y,px:q.x,py:q.y,start:0,
    fx:safe?fx:q.x,fy:safe?fy:q.y,prevFX:safe?fx:q.x,prevFY:safe?fy:q.y}
   continue
  }
  if(s.x!==q.x||s.y!==q.y){
   s.prevFX=s.fx;s.prevFY=s.fy;s.fx=s.x;s.fy=s.y
   s.px=s.x;s.py=s.y;s.x=q.x;s.y=q.y;s.start=now
  }
 }
}
function draw(time){
 if(!bg)return
 const t=reduced.matches?0:time
 const W=scene.width,H=scene.height
 const live=state?state.players.filter(p=>p.map===map.id&&(p.online||p.id===state.me)):[]
 const positions=live.map(q=>{
  const s=sprites[q.id],a=reduced.matches?1:Math.min(1,Math.max(0,(time-s.start)/145))
  return {q,s,a,x:s.px+(s.x-s.px)*a,y:s.py+(s.y-s.py)*a}
 })
 const mine=positions.find(p=>p.q.id===state?.me)
 const cx=mine?mine.x:20+Math.sin(t/13000)*3,cy=mine?mine.y:15
 camera.x=Math.round(Math.max(0,Math.min(bg.width-W,(cx+.5)*tile-W/2)))
 camera.y=Math.round(Math.max(0,Math.min(bg.height-H,(cy+.5)*tile-H*.51)))
 g.save();g.translate(-camera.x,-camera.y)
 g.drawImage(bg,0,0)
 if(map.theme==='outdoors')outdoorEffects(g,t,bg,map)
 if(map.region==='lanternfen'||map.id===world.outdoors)lanternScenery(g,map,t)
 forestOverlay(g,map,t)
 for(const r of route)oval(g,r.x*tile+12,r.y*tile+12,2,2,'#fff9cb')
 const point=state&&trackedPoint()
 const marker=point&&(point.map===map.id?point:nextDoor(point))
 const items=(state?active():objects().filter(o=>!o.show&&usable(o))).map(o=>({o,y:o.y}))
 for(const p of positions)items.push(p)
 for(const {o,q,s,x,y,a} of items.sort((a,b)=>a.y-b.y||Number(a.q?.id===state?.me)-Number(b.q?.id===state?.me))){
  if(o){
   const ox=o.x*tile+12,oy=o.y*tile+21
   drawObject(g,o,ox,oy,t)
   if(o.id===marker?.id)drawMarker(g,ox+(map.type==='exterior'?0:16),oy-25,t)
   if(state&&dist(me(),o)<=2&&o.id!==focusId&&o.kind!=='door')label(g,ox,oy-26,o.label)
   continue
  }
  const same=live.filter(p=>p.x===q.x&&p.y===q.y)
  const offset=(same.indexOf(q)-(same.length-1)/2)*Math.min(8,22/same.length)
  const xx=Math.round(x*tile+12+offset),yy=Math.round(y*tile+21)
  const tx=Math.round((s.prevFX+(s.fx-s.prevFX)*a)*tile+6)
  const ty=Math.round((s.prevFY+(s.fy-s.prevFY)*a)*tile+22)
  shadow(g,tx,ty,6);critter(g,tx,ty,q.lead,Math.round(1+Math.sin(t/185)))
  shadow(g,xx,yy);trainer(g,xx,yy,q.skin,q.face,a<1?1:0)
  if(same.length===1||q.id===state.me)label(g,xx,yy-28,q.name,q.id===state.me?'#fffde6':ink,q.id===state.me?'#184d46':'#fffbe2')
 }
 if(map.id==='music')bandLights(g,state?.music.stage===5,bandBeat)
 g.restore()
 box(ctx,0,0,canvas.width,canvas.height,map.type==='interior'?roomPalette(map.theme).border:forestThemes.includes(map.theme)?'#24483a':'#294c50')
 ctx.drawImage(scene,viewport.x,viewport.y,W*viewport.scale,H*viewport.scale)
 if(state&&!reduced.matches&&time-transitionAt<180){
  ctx.fillStyle='rgba(22,32,41,'+(.55*(1-(time-transitionAt)/180))+')'
  ctx.fillRect(0,0,canvas.width,canvas.height)
 }
}
let travelEpoch=0,pendingBoard=null,doorFlight=null,crossing=null
function idle(){return state&&connected&&!state.paused&&!me().battle&&!crossing&&$('shade').hidden}
function clearMovement(){held='';queuedDirection='';route=[];target=null;journey=null}
function stop(){
 clearMovement()
 travelEpoch++
 pendingBoard=null
 if(crossing)endCrossing(false)
}
function destination(j){
 return j.player===null?j.o:state.players[j.player]
}
function positionKey(p){return p&&[p.map,p.x,p.y,p.online].join('/')}
function go(o,interact=true,player=null){
 if(!o)return toast('That stop is no longer here.')
 if(!idle())return toast(state.paused?'The guide paused play.':me().battle?'Finish your encounter first.':'Wait for the current action.')
 stop()
 journey={o,interact,player}
 planRoute()
}
function planRoute(){
 const {interact,player}=journey
 const point=destination(journey)
 if(!point||(player!==null&&!point.online)){stop();return toast('That explorer is away.')}
 const leg=routeLeg(me(),point,interact||player!==null)
 if(!leg){stop();return toast('There’s no open trail to that stop.')}
 route=leg.path
 target=leg.door?.id||(interact?point.id:null)
 journey.position=positionKey(point)
 journey.unlocked=travelKey()
}
function requestPassage(o,continuing=null){
 const ferry=o.mode==='ferry'
 const regional=o.mode==='road'&&map.region!==world.maps[o.to].region
 if(!ferry&&!regional)return useDoor(o,continuing,actor())
 if(ferry)dialog('boarding','Board the Bell Ferry?',note('Sail to '+esc(mapName(o.to))+'. The ferry is free.')+
  small('“The name is gone. Can you help me find it?”')+row(b('boardFerry','Board','primary'),b('close','Stay here')))
 else dialog('boarding',o.unlock?'Cross the living arch?':'Cross Foxglove Lane?',
  note('Walk to '+esc(mapName(o.to))+'.')+row(b('crossRoad','Cross','primary'),b('close','Stay here')))
 pendingBoard={o,continuing,local:modalLocal}
}
function resumeJourney(continuing,epoch){
 if(continuing&&travelEpoch===epoch&&idle()){journey=continuing;planRoute()}
}
async function useDoor(o,continuing,local){
 clearMovement()
 const epoch=travelEpoch
 doorFlight={to:o.to,round:local.round}
 const result=await act({cmd:'door',id:o.id,...local})
 doorFlight=null
 if(!result||travelEpoch!==epoch||state.round!==local.round||me().map!==o.to)return
 if(o.mode==='ferry'&&!reduced.matches){
  $('crossingName').textContent='Sailing to '+mapName(o.to)
  $('crossing').hidden=false
  crossing={continuing,epoch,timer:setTimeout(()=>endCrossing(),920)}
  tone(415,.22)
 }else resumeJourney(continuing,epoch)
}
function endCrossing(resume=true){
 if(!crossing)return
 const {continuing,epoch,timer}=crossing
 clearTimeout(timer)
 crossing=null
 $('crossing').hidden=true
 if(resume)resumeJourney(continuing,epoch)
}
async function walk(t){
 if(!idle()||walking||t-lastStep<156||t-transitionAt<200||busy)return
 const p=me()
 if(journey&&(journey.position!==positionKey(destination(journey))||journey.unlocked!==travelKey())){
  planRoute()
 }
 if(held||queuedDirection||route.length){
  const r=held||queuedDirection?null:route.shift(),dir=held||queuedDirection||r.dir
  queuedDirection=''
  const [dx,dy]=vectors[dir]
  if(!free(p.x+dx,p.y+dy)||(r&&(r.x!==p.x+dx||r.y!==p.y+dy))){stop();return}
  walking=true;lastStep=t
  const epoch=travelEpoch
  const res=await act({cmd:'move',dir},true)
  walking=false;lastStep=performance.now()
  if(!res&&travelEpoch===epoch)stop()
 }else if(target){
  const o=byId(target)
  const continuing=journey&&destination(journey)?.map!==map.id?journey:null
  clearMovement()
  if(o&&dist(p,o)<=1){
   if(o.kind==='door')await requestPassage(o,continuing)
   else visit(o)
  }
 }else if(journey)stop()
}
let prev=0
function frame(t){
 if(t-prev>31){prev=t;draw(t);walk(t);animateAtlas(t)}
 requestAnimationFrame(frame)
}
function press(d){if(idle()){stop();held=d;queuedDirection=d;walk(performance.now()+1)}}
const keys={arrowup:'N',w:'N',arrowdown:'S',s:'S',arrowright:'E',d:'E',arrowleft:'W',a:'W'}
window.addEventListener('keydown',e=>{
 if(!state||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){closeSheet();stop();return}
 const dir=keys[e.key.toLowerCase()]
 if(dir&&modal==='boarding'&&!e.repeat)closeSheet()
 if(!idle())return
 if(dir){e.preventDefault();if(!e.repeat)press(dir)}
 else if(e.key===' '||e.key.toLowerCase()==='e'){if(document.activeElement?.tagName!=='BUTTON'||e.key!==' '){e.preventDefault();interact()}}
 else if(e.key.toLowerCase()==='m')openPanel('map')
})
window.addEventListener('keyup',e=>{if(keys[e.key.toLowerCase()]===held)held=''})
window.addEventListener('blur',stop)
window.addEventListener('resize',()=>{if(bg)resize()})
$('pad').addEventListener('pointerdown',e=>{
 const btn=e.target.closest('[data-dir]')
 if(btn&&modal==='boarding')closeSheet()
 if(btn){e.preventDefault();btn.setPointerCapture(e.pointerId);press(btn.dataset.dir)}
})
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(type,()=>held='')
canvas.addEventListener('pointerdown',e=>{
 if(!idle())return
 const r=canvas.getBoundingClientRect()
 const px=((e.clientX-r.left)*canvas.width/r.width-viewport.x)/viewport.scale
 const py=((e.clientY-r.top)*canvas.height/r.height-viewport.y)/viewport.scale
 if(px<0||py<0||px>=scene.width||py>=scene.height){stop();return}
 const x=Math.floor((px+camera.x)/tile),y=Math.floor((py+camera.y)/tile)
 const o=active().find(v=>v.x===x&&v.y===y||v.anchor?.[0]===x&&v.anchor?.[1]===y)
 if(o)go(o);else if(free(x,y))go({x,y},false);else if(world.tileUnlocks[map.grid[y]?.[x]])toast('This path is still closed. Take the main trail.');else toast('Try a clear floor tile or path.')
})
