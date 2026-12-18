const $=id=>document.getElementById(id)
const canvas=$('land'),ctx=canvas.getContext('2d')
let world,bg,state,zoom=0,camera={x:0,y:0},sprites={},route=[],target=null,held='',lastStep=0,walking=false,focusId=null
const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]}
const dist=(p,o)=>Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))
const objects=()=>world.objects.concat(state?.extras||[])
const me=()=>state.players[state.me]
const active=()=>objects().filter(o=>o.kind!=='wild'||!me().met.includes(o.id))
const byId=id=>active().find(o=>o.id===id)
const goal=()=>world.quests[state.step][2]
const free=(x,y)=>'.,-='.includes(world.grid[y]?.[x]||'#')
function findPath(origin,point,adjacent=false){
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
function resize(){
 const width=canvas.clientWidth,height=canvas.clientHeight
 const scale=Math.max(1.25,Math.min(5,(width<600?1.95:width<960?2.45:3)+zoom*.5))
 canvas.width=Math.min(bg.width,Math.round(width/scale))
 canvas.height=Math.min(bg.height,Math.round(height/scale))
 ctx.imageSmoothingEnabled=false
}
function updateSprites(){
 const now=performance.now()
 for(const q of state.players){
  let s=sprites[q.id]
  if(!s||dist(s,q)>1){sprites[q.id]={x:q.x,y:q.y,px:q.x,py:q.y,start:0,tailX:q.x-.68,tailY:q.y+.17};continue}
  if(s.x!==q.x||s.y!==q.y){
   s.px=s.x;s.py=s.y;s.x=q.x;s.y=q.y;s.start=now
  }
 }
}
function draw(t){
 if(!bg)return
 const W=canvas.width,H=canvas.height
 const live=state?state.players.filter(p=>p.online||p.id===state.me):[]
 const positions=live.map(q=>{
  const s=sprites[q.id],a=Math.min(1,(t-s.start)/145)
  const x=s.px+(s.x-s.px)*a,y=s.py+(s.y-s.py)*a
  return {q,s,x,y,moving:a<1}
 })
 const mine=positions.find(p=>p.q.id===state?.me)
 const cx=mine?mine.x:20+Math.sin(t/13000)*3,cy=mine?mine.y:15
 camera.x=Math.round(Math.max(0,Math.min(bg.width-W,(cx+.5)*tile-W/2)))
 camera.y=Math.round(Math.max(0,Math.min(bg.height-H,(cy+.5)*tile-H*.51)))
 ctx.save();ctx.translate(-camera.x,-camera.y)
 ctx.drawImage(bg,0,0)
 for(let k=0;k<65;k++){
  let x=32*tile+(k*41+Math.floor(t/160))%93,y=(k*119)%bg.height
  if(world.grid[Math.floor(y/tile)][Math.floor(x/tile)]==='~')box(ctx,x,y,3,1,'#aff6e6')
 }
 for(let r of route)oval(ctx,r.x*tile+12,r.y*tile+12,2,2,'#fff9cb')
 for(let o of (state?active():objects())){
  let x=o.x*tile+12,y=o.y*tile+21
  drawObject(ctx,o,x,y,t)
  if(state&&goal()===o.id)drawMarker(ctx,x,y-25,t)
  else if(state&&dist(me(),o)<=2&&o.id!==focusId)label(ctx,x,y-26,o.label)
 }
 for(let {q,s,x,y,moving} of positions.sort((a,b)=>a.y-b.y||Number(a.q.id===state.me)-Number(b.q.id===state.me))){
  let same=live.filter(p=>p.x===q.x&&p.y===q.y)
  let offset=(same.indexOf(q)-(same.length-1)/2)*9
  const xx=Math.round(x*24+12+offset),yy=Math.round(y*24+21)
  if(Math.hypot(x-s.tailX,y-s.tailY)>.81){s.tailX+=(x-s.tailX)*.19;s.tailY+=(y-s.tailY)*.19}
  let tx=Math.round(s.tailX*24+12),ty=Math.round(s.tailY*24+21)
  shadow(ctx,tx,ty,6);critter(ctx,tx,ty,q.lead,Math.round(1+Math.sin(t/185)))
  shadow(ctx,xx,yy)
  trainer(ctx,xx,yy,q.skin,q.face,moving?1:0)
  if(same.length===1||q.id===state.me)label(ctx,xx,yy-28,q.name,q.id===state.me?'#fffde6':ink,q.id===state.me?'#184d46':'#fffbe2')
 }
 ctx.restore()
 // Light drifting pollen.
 for(let k=0;k<18;k++){
  let x=Math.floor((k*109+t/85)%W),y=Math.floor((k*89+t/120+5*Math.sin(k+t/900))%H)
  box(ctx,x,y,2,1,'#fffacd99')
 }
}
function idle(){return state&&!state.paused&&!me().battle&&$('shade').hidden}
function stop(){held='';route=[];target=null}
function go(o,interact=true){
 if(!o)return toast('That stop is no longer here.')
 if(!idle())return toast(state.paused?'The guide paused play.':'Finish your encounter first.')
 stop()
 const path=findPath(me(),o,interact)
 if(!path)return toast('Pick an open tile on the trail.')
 route=path;target=interact?o.id:null
 if(!path.length&&target){target=null;visit(o)}
}
async function walk(t){
 if(!idle()||walking||t-lastStep<156||busy)return
 let p=me()
 if(held||route.length){
  let r=held?null:route.shift(),dir=held||r.dir
  let [dx,dy]=vectors[dir]
  if(!free(p.x+dx,p.y+dy)||(r&&(r.x!==p.x+dx||r.y!==p.y+dy))){route=[];target=null;return}
  walking=true;lastStep=t
  let res=await act({cmd:'move',dir,from:[p.x,p.y],round:state.round},true)
  walking=false
  if(!res){route=[];target=null}
 }else if(target){
  const o=byId(target);target=null
  if(o&&dist(p,o)<=1)visit(o)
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
 let dir=keys[e.key.toLowerCase()]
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
for(let type of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(type,()=>held='')
canvas.addEventListener('pointerdown',e=>{
 if(!idle())return
 const r=canvas.getBoundingClientRect()
 const x=Math.floor(((e.clientX-r.left)*canvas.width/r.width+camera.x)/tile)
 const y=Math.floor(((e.clientY-r.top)*canvas.height/r.height+camera.y)/tile)
 const o=active().find(v=>v.x===x&&v.y===y)
 if(o)go(o);else if(free(x,y))go({x,y},false);else toast('Try a clear patch of grass or a path.')
})
