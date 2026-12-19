let atlasView='here',atlasRegion=null
const trackOptions={main:'Mossbank story',music:'The Missing Beat',lantern:'Lantern quest'}
function trackingKey(){return sessionName+':track:'+me().id+':'+me().name}
function tracking(){
 const value=localStorage.getItem(trackingKey())
 return Object.hasOwn(trackOptions,value)?value:'main'
}
function trackedPoint(){
 const mode=tracking()
 return anywhere(mode==='lantern'?lanternStop():mode==='music'?musicStop():goal())
}
function trackLabel(point=trackedPoint()){
 if(!point)return 'Explore map'
 return (point.map===map.id?'Walk to ':'Follow trail to ')+esc(point.label)
}
function mapLabel(o){
 if(o.id==='bell_ferry')return 'Bell Ferry · '+mapName('reedcross')
 if(o.mode==='road'&&o.to==='reedcross')return o.unlock?'Lantern path · '+mapName('reedcross'):'Main trail · '+mapName('reedcross')
 return o.label
}
function knownRegions(){
 return Object.values(world.regions).filter(r=>!r.discovery||state.discoveries[r.discovery])
}
function showAtlas(view='here',region=map.region){
 atlasView=view;atlasRegion=region
 dialog('map','The Bellwater Atlas','<div id="atlasTabs" class="atlasTabs" aria-label="Map view"></div>'+
  '<div id="atlasRoute"></div><div id="atlasContent"></div><div id="mapParty"></div>',true)
 renderAtlas()
}
function renderAtlas(){
 const regions=knownRegions()
 const region=world.regions[atlasRegion]
 const here=atlasView==='here'
 change($('atlasTabs'),['here','region','world'].map((id,i)=>'<button data-do="atlas:'+id+'" aria-pressed="'+
  (atlasView===id)+'">'+['Here','Region','World'][i]+'</button>').join(''))
 const onRoute=journey&&destination(journey)
 const exit=onRoute&&nextDoor(onRoute)
 const tracked=trackedPoint()
 const signed=tracked&&nextDoor(tracked)
 change($('atlasRoute'),onRoute?note('Walking to '+esc(onRoute.label||onRoute.name)+'.'+(exit?' Next: '+esc(mapLabel(exit))+'.':''))+
  row(b('cancelRoute','Cancel route','minor'),b('close','Keep walking','primary')):
  signed?small('Tracked trail · Next: '+esc(mapLabel(signed))):'')
 let content=''
 if(here){
  content='<h3>'+esc(mapName(map.id))+'</h3><canvas id="overview" aria-label="Walkable map of '+esc(mapName(map.id))+'"></canvas>'+
   small('Red marks you. Blue marks explorers here. Gold marks your tracked trail.')+
   '<div class="trail">'+active().map(o=>b('go:'+o.id,(o.kind==='wild'?img(o.s,false,28):'')+esc(mapLabel(o)),
    o.id===tracked?.id?'gold':'choice')).join('')+'</div>'
 }else{
  const caption=atlasView==='world'?'Known Bellwater shores':region.name
  content='<canvas id="atlasArt" width="452" height="226" aria-label="'+esc(caption)+'"></canvas>'+
   (atlasView==='world'?
    '<div class="atlasPlaces">'+regions.map(r=>b('regionAtlas:'+r.id,'<strong>'+r.number+'</strong> '+esc(r.name),'choice')).join('')+'</div>'+
    para(state.discoveries.lanternfen?'The blue dots trace the Bell Ferry.':state.discoveries.ticket?'The ticket hints at a landing in the fog.':'A boat waits by the river.'):
    '<h3>'+region.number+' · '+esc(region.name)+'</h3>'+
    (region.id==='mossbank_valley'?small('Rustle Woods · Reedwater · Star Hill'):'')+
    '<div class="trail">'+Object.values(world.maps).filter(m=>m.region===region.id).map(m=>
     m.id===map.id?'<span class="atlasHere">'+esc(mapName(m.id))+' · Here</span>':
      b('toMap:'+m.id,esc(mapName(m.id)))).join('')+'</div>')+
   (state.lantern.stamp?note('✦ Lanternfen stamp · '+esc(dedicationName()+' aglow.')+' Lantern path open.'): '')
 }
 change($('atlasContent'),content)
 if(here)drawMap()
 else paintAtlas(reduced.matches?0:performance.now())
 change($('mapParty'),small(state.players.map(p=>esc(p.name)+' · '+esc(mapName(p.map))+' · '+(p.online?'Online':'Away')).join('<br>')))
}
function drawMap(){
 const m=$('overview'),g=m.getContext('2d')
 m.width=bg.width;m.height=bg.height
 g.drawImage(bg,0,0)
 lanternScenery(g,map,0)
 const point=trackedPoint(),mark=point?.map===map.id?point:nextDoor(point)
 for(const o of active()){
  const x=o.x*24+12,y=o.y*24+12,r=map.type==='exterior'?10:4
  oval(g,x,y,r+2,r+2,ink);oval(g,x,y,r,r,o.id===mark?.id?'#ffcc16':o.kind==='wild'?'#ffeae0':'#88f4c6')
 }
 for(const q of state.players.filter(p=>p.online&&p.map===map.id)){
  const x=q.x*24+12,y=q.y*24+12,r=map.type==='exterior'?13:6
  oval(g,x,y,r+2,r+2,ink);oval(g,x,y,r,r,q.id===state.me?'#eb5446':'#54b2ff')
 }
}
function animateAtlas(t){
 if($('atlasArt')&&!$('shade').hidden&&!reduced.matches)paintAtlas(t)
}
function paintAtlas(t){
 const c=$('atlasArt'),g=c.getContext('2d'),water='#c8e2d7',pen='#725c43'
 const fan=atlasView==='world',marsh=atlasRegion==='lanternfen',seen=state.discoveries.lanternfen
 const island=(x,y,a,b,light)=>{
  g.save()
  g.translate(x,y);g.scale(a/100,b/100)
  g.beginPath();g.moveTo(-96,14)
  g.bezierCurveTo(-106,-22,-79,-69,-46,-69);g.bezierCurveTo(-16,-78,32,-94,63,-63)
  g.bezierCurveTo(90,-47,109,-22,92,12);g.bezierCurveTo(75,34,104,68,50,71)
  g.bezierCurveTo(10,87,-49,78,-75,60);g.bezierCurveTo(-101,54,-85,36,-96,14)
  g.fillStyle=light;g.fill();g.strokeStyle=pen;g.lineWidth=3;g.stroke();g.restore()
 }
 const caption=(x,y,text,sub)=>{
  g.textAlign='center';g.fillStyle='#473b39';g.font='bold 18px Trail, sans-serif';g.fillText(text,x,y)
  if(sub){g.font='bold 13px Trail, sans-serif';g.fillText(sub,x,y+19)}
 }
 const grove=(x,y,tint)=>{
  g.fillStyle=tint
  for(let i=0;i<3;i++){
   const dx=i*14,dy=i===1?4:0
   g.beginPath();g.moveTo(x+dx,y-dy-9);g.lineTo(x+dx-4,y-dy);g.lineTo(x+dx+4,y-dy);g.fill()
   box(g,x+dx-1,y-dy,2,4,tint)
  }
 }
 const reedmark=(x,y)=>{
  for(let i=0;i<4;i++){
   box(g,x+i*5,y-i%2*4,1,8,'#7b8062')
   box(g,x+i*5-1,y-i%2*4,3,3,'#9b805b')
  }
 }
 const marker=(x,y,txt)=>{
  oval(g,x,y,15,15,'#f9ecc9');oval(g,x,y,12,12,pen)
  g.fillStyle='#fff1ca';g.font='bold 12px Trail, sans-serif';g.textAlign='center';g.fillText(txt,x,y+4)
 }
 box(g,0,0,c.width,c.height,'#f1e1b8');box(g,8,8,c.width-16,c.height-16,water)
 for(let i=0;i<45;i++){
  const x=14+(i*101)%420,y=12+(i*43)%195
  const d=Math.round(Math.sin(t/690+i)*3)
  box(g,x+d,y,12,1,'#a2c9bc');box(g,x+2+d,y+2,7,1,'#e1f0d9')
 }
 if(fan){
  island(seen?118:198,105,108,105,'#dce1a3')
  if(seen){
   island(334,107,95,102,'#c7d2a0')
   g.beginPath();g.setLineDash([3,7]);g.lineWidth=3;g.strokeStyle='#407f9a'
   g.moveTo(194,112);g.quadraticCurveTo(231,145,263,114);g.stroke();g.setLineDash([])
   box(g,222,127,12,4,'#447b8b');box(g,224,123,7,4,'#f4ce89')
   reedmark(286,91);reedmark(376,70);reedmark(349,153)
   marker(335,76,'02');caption(336,112,'Lanternfen','Bell Ferry landing')
  }
  const x=seen?118:198
  grove(x-52,77,'#829064');grove(x+48,83,'#829064');grove(x-21,150,'#829064')
  marker(x,72,'01');caption(x,110,'Mossbank Valley','⌂ Home')
 }else if(marsh){
  island(221,112,201,113,'#c4d39c')
  g.strokeStyle='#81694d';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(85,132)
  g.lineTo(124,84);g.lineTo(255,79);g.lineTo(330,132);g.stroke()
  if(state.lantern.stamp){
   g.strokeStyle='#d5ae5d';g.setLineDash([4,8]);g.beginPath();g.moveTo(87,134);g.lineTo(325,136);g.stroke();g.setLineDash([])
  }
  marker(85,132,'⚓');marker(243,81,'2');marker(332,132,'⌂')
  caption(106,174,mapName('reedcross'));caption(255,54,'Firefly Boardwalk');caption(324,175,'Lamp Keeper’s Hut')
 }else{
  island(224,110,190,110,'#dce1a3')
  g.strokeStyle='#68a8b0';g.lineWidth=12;g.beginPath();g.moveTo(275,40);g.quadraticCurveTo(236,91,272,112);g.quadraticCurveTo(303,152,268,180);g.stroke()
  marker(212,103,'⌂');marker(289,135,'⚓');caption(174,141,'Mossbank');caption(295,172,'Bell Ferry')
  caption(126,83,'Rustle Woods');caption(325,92,'Reedwater');caption(216,57,'Star Hill')
 }
 g.strokeStyle=pen;g.lineWidth=1;g.strokeRect(8.5,8.5,c.width-17,c.height-17)
}
