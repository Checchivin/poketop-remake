const $=id=>document.getElementById(id)
const canvas=$('land'),ctx=canvas.getContext('2d')
const scene=document.createElement('canvas'),g=scene.getContext('2d')
const sceneryCache=new Map()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let world,map,bg,state,zoom=0,camera={x:0,y:0},viewport
let sprites={},route=[],target=null,journey=null,held='',lastStep=0,walking=false,focusId=null
let transitionAt=0
const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]}
const me=()=>state.players[state.me]
const dist=(p,o)=>p.map&&o.map&&p.map!==o.map?Infinity:Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))
const objects=(id=map.id)=>world.maps[id].objects.concat(world.maps[id].doors,(state?.extras||[]).filter(o=>o.map===id))
const active=()=>objects().filter(o=>o.kind!=='wild'||!state||!me().met.includes(o.id))
const byId=id=>active().find(o=>o.id===id)
const anywhere=id=>Object.keys(world.maps).flatMap(id=>objects(id)).find(o=>o.id===id)
const goal=()=>world.quests[state.step][2]
const free=(x,y)=>'.,-=res+'.includes(map.grid[y]?.[x]||'#')
const mapName=id=>world.maps[id].name
function nextDoor(id){
 return map.doors.find(d=>d.to===id)||map.doors.find(d=>d.to===world.outdoors)
}
function findPath(origin,point,adjacent=false){
 if(dist(origin,point)===Infinity)return null
 const queue=[{x:origin.x,y:origin.y,path:[]}], seen=new Set([origin.x+','+origin.y])
 for(let head=0;head<queue.length;head++){
  const p=queue[head]
  if(dist(p,point)<=(adjacent?1:0))return p.path
  for(const [dir,[dx,dy]] of Object.entries(vectors)){
   const x=p.x+dx,y=p.y+dy,key=x+','+y
   if(!free(x,y)||seen.has(key))continue
   seen.add(key);queue.push({x,y,path:p.path.concat({x,y,dir})})
  }
 }
 return null
}
function selectMap(id){
 map=world.maps[id]
 canvas.setAttribute('aria-label',map.name+'. Tap a floor or path to walk, or use the arrow keys.')
 if(!sceneryCache.has(id))sceneryCache.set(id,map.theme==='outdoors'?scenery(map):roomScenery(map))
 bg=sceneryCache.get(id)
 sprites={}
 camera={x:0,y:0}
 transitionAt=performance.now()
 resize()
}
function resize(){
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const width=canvas.clientWidth,height=canvas.clientHeight,indoors=map.theme!=='outdoors'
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
 for(const r of route)oval(g,r.x*tile+12,r.y*tile+12,2,2,'#fff9cb')
 const marker=state&&goal()?(map.id===world.outdoors?byId(goal()):nextDoor(world.outdoors)):null
 const items=(state?active():objects()).map(o=>({o,y:o.y}))
 for(const p of positions)items.push(p)
 for(const {o,q,s,x,y,a} of items.sort((a,b)=>a.y-b.y||Number(a.q?.id===state?.me)-Number(b.q?.id===state?.me))){
  if(o){
   const ox=o.x*tile+12,oy=o.y*tile+21
   drawObject(g,o,ox,oy,t)
   if(o.id===marker?.id)drawMarker(g,ox+(map.id===world.outdoors?0:16),oy-25,t)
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
 box(ctx,0,0,canvas.width,canvas.height,map.theme==='outdoors'?'#365949':roomPalette(map.theme).border)
 ctx.drawImage(scene,viewport.x,viewport.y,W*viewport.scale,H*viewport.scale)
 if(state&&!reduced.matches&&time-transitionAt<180){
  ctx.fillStyle='rgba(22,32,41,'+(.55*(1-(time-transitionAt)/180))+')'
  ctx.fillRect(0,0,canvas.width,canvas.height)
 }
}
function idle(){return state&&connected&&!state.paused&&!me().battle&&$('shade').hidden}
function stop(){held='';route=[];target=null;journey=null}
function go(o,interact=true,player=null){
 if(!o)return toast('That stop is no longer here.')
 if(!idle())return toast(state.paused?'The guide paused play.':me().battle?'Finish your encounter first.':'Waiting for the host.')
 stop()
 journey={o,interact,player}
 planRoute()
}
function planRoute(){
 const {o,interact,player}=journey
 const point=player===null?o:state.players[player]
 if(!point||(player!==null&&!point.online)){stop();return toast('That explorer is away.')}
 const remote=point.map&&point.map!==map.id
 const waypoint=remote?nextDoor(point.map):point
 const path=waypoint&&findPath(me(),waypoint,remote||interact||player!==null)
 if(!path){stop();return toast('Try an open tile on the path.')}
 route=path
 target=remote||interact?waypoint.id:null
}
async function useDoor(o,continuing=null){
 const round=state.round
 stop()
 const result=await act({cmd:'door',id:o.id})
 if(result&&continuing&&state.round===round&&me().map===o.to&&idle()){
  journey=continuing
  planRoute()
 }
}
async function walk(t){
 if(!idle()||walking||t-lastStep<156||t-transitionAt<200||busy)return
 const p=me()
 if(held||route.length){
  const r=held?null:route.shift(),dir=held||r.dir
  const [dx,dy]=vectors[dir]
  if(!free(p.x+dx,p.y+dy)||(r&&(r.x!==p.x+dx||r.y!==p.y+dy))){stop();return}
  walking=true;lastStep=t
  const res=await act({cmd:'move',dir},true)
  walking=false
  if(!res)stop()
 }else if(target){
  const o=byId(target),continuing=journey
  if(continuing&&continuing.player!==null){
   const other=state.players[continuing.player]
   if(!other.online||nextDoor(other.map)?.id!==target||other.map===map.id){planRoute();return}
  }
  stop()
  if(o&&dist(p,o)<=1){
   if(o.kind==='door'){
    const remote=continuing&&(continuing.player===null?continuing.o.map:state.players[continuing.player].map)!==map.id
    await useDoor(o,remote?continuing:null)
   }
   else visit(o)
  }
 }else if(journey){
  const other=state.players[journey.player]
  if(other&&(dist(p,other)>1||!other.online))planRoute()
  else stop()
 }
}
let prev=0
function frame(t){
 if(t-prev>31){prev=t;draw(t);walk(t)}
 requestAnimationFrame(frame)
}
function press(d){if(idle()){stop();held=d;walk(performance.now()+1)}}
const keys={arrowup:'N',w:'N',arrowdown:'S',s:'S',arrowright:'E',d:'E',arrowleft:'W',a:'W'}
window.addEventListener('keydown',e=>{
 if(!state||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){closeSheet();stop();return}
 if(!idle())return
 const dir=keys[e.key.toLowerCase()]
 if(dir){e.preventDefault();if(!e.repeat){lastStep=0;press(dir)}}
 else if(e.key===' '||e.key.toLowerCase()==='e'){if(document.activeElement?.tagName!=='BUTTON'||e.key!==' '){e.preventDefault();interact()}}
 else if(e.key.toLowerCase()==='m')openPanel('map')
})
window.addEventListener('keyup',e=>{if(keys[e.key.toLowerCase()]===held)held=''})
window.addEventListener('blur',stop)
window.addEventListener('resize',()=>{if(bg)resize()})
$('pad').addEventListener('pointerdown',e=>{
 const btn=e.target.closest('[data-dir]')
 if(btn){e.preventDefault();btn.setPointerCapture(e.pointerId);lastStep=0;press(btn.dataset.dir)}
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
 if(o)go(o);else if(free(x,y))go({x,y},false);else toast('Try a clear floor tile or path.')
})
