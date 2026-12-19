let atlasView='here',atlasRegion=null
const trackOptions={main:'Mossbank story',music:'The Missing Beat',lantern:'Lantern quest',briarwood:'Briarwood'}
function trackingKey(){return sessionName+':track:'+me().id+':'+me().name}
function tracking(){
 const value=localStorage.getItem(trackingKey())
 return Object.hasOwn(trackOptions,value)?value:'main'
}
function trackedPoint(){
 const mode=tracking()
 return anywhere(mode==='briarwood'?briarStop():mode==='lantern'?lanternStop():mode==='music'?musicStop():goal())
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
 const west=state.briarwood.stamp?'The grove is restored. The living arch is open.':
  state.discoveries.briarwood?'Foxglove Lane leads west to Briarwood.':
   state.discoveries.briarwoodRumor?'The west sign says “Foxglove. Follow the bells.”':'A sign points west through Rustle Woods.'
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
  const caption=atlasView==='world'?'Known regions of Bellwater':region.name
  content='<canvas id="atlasArt" width="452" height="226" aria-label="'+esc(caption)+'"></canvas>'+
   (atlasView==='world'?
    '<div class="atlasPlaces">'+regions.map(r=>b('regionAtlas:'+r.id,'<strong>'+r.number+'</strong> '+esc(r.name),'choice')).join('')+'</div>'+
    para(state.discoveries.lanternfen?'The blue dots trace the Bell Ferry.':state.discoveries.ticket?'The ticket hints at a landing in the fog.':'A boat waits by the river.')+small(west):
    '<h3>'+region.number+' · '+esc(region.name)+'</h3>'+
    (region.id==='mossbank_valley'?small('Rustle Woods · Reedwater · Star Hill'):'')+
    '<div class="trail">'+Object.values(world.maps).filter(m=>m.region===region.id).map(m=>
     m.id===map.id?'<span class="atlasHere">'+esc(mapName(m.id))+' · Here</span>':
      b('toMap:'+m.id,esc(mapName(m.id)))).join('')+'</div>')+
   (state.briarwood.stamp?note('✦ Briarwood stamp · '+esc(pathNames[state.briarwood.choice])+'. Living arch open.'):'')+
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
 forestOverlay(g,map,0)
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
 const fan=atlasView==='world',marsh=atlasRegion==='lanternfen',seen=state.discoveries.lanternfen,west=state.discoveries.briarwood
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
  const x=west?224:seen?118:205
  island(x,105,west?73:108,101,'#dce1a3')
  if(west){
   island(78,114,69,99,'#aeca89')
   g.beginPath();g.setLineDash([7,4]);g.lineWidth=3;g.strokeStyle='#547b51'
   g.moveTo(121,120);g.lineTo(138,128);g.lineTo(161,115);g.stroke();g.setLineDash([])
   oval(g,142,122,4,2,'#547b51')
   if(state.briarwood.stamp){
    g.beginPath();g.setLineDash([3,6]);g.lineWidth=2;g.strokeStyle='#9a5e80'
    g.moveTo(111,149);g.quadraticCurveTo(140,165,163,139);g.stroke();g.setLineDash([])
   }
   grove(36,133,'#628352');grove(64,152,'#628352')
   marker(79,87,'03');caption(80,114,'Briarwood',state.briarwood.stamp?'Arch open':'Foxglove Lane')
  }else{
   const rumor=state.discoveries.briarwoodRumor
   g.strokeStyle='#83956f';g.lineWidth=2;g.setLineDash([3,4]);g.beginPath()
   g.moveTo(x-(rumor?120:97),108);g.lineTo(x-68,112);g.stroke();g.setLineDash([])
   oval(g,x-(rumor?122:99),108,4,2,'#63835f')
   if(rumor)caption(x-115,135,'Foxglove?')
  }
  if(seen){
   const mx=west?377:334
   island(mx,107,west?62:95,102,'#c7d2a0')
   const from=west?x+61:194,end=west?mx-49:263
   g.beginPath();g.setLineDash([3,7]);g.lineWidth=3;g.strokeStyle='#407f9a'
   g.moveTo(from,112);g.quadraticCurveTo((from+end)/2,151,end,114);g.stroke();g.setLineDash([])
   box(g,(from+end)/2-5,126,10,4,'#447b8b')
   reedmark(mx-36,91);reedmark(mx+27,70);reedmark(mx+12,153)
   marker(mx,76,'02');caption(mx,112,'Lanternfen','Bell Ferry')
  }
  grove(x-52,77,'#829064');grove(x+30,83,'#829064');grove(x-21,150,'#829064')
  marker(x,72,'01');caption(x,110,west?'Mossbank':'Mossbank Valley','⌂ Home')
 }else if(atlasRegion==='briarwood'){
  island(220,106,201,105,'#b9ce91')
  grove(61,76,'#698b66');grove(171,152,'#698b66');grove(325,67,'#698b66')
  g.strokeStyle='#76704d';g.lineWidth=4;g.beginPath();g.moveTo(80,112);g.lineTo(122,102);g.lineTo(219,133)
  g.lineTo(275,105);g.lineTo(344,112);g.stroke()
  if(state.briarwood.stamp){
   g.setLineDash([4,5]);g.strokeStyle='#8d5982';g.beginPath();g.moveTo(345,112);g.lineTo(390,146);g.stroke();g.setLineDash([])
   caption(357,172,'Living arch')
  }
  marker(80,112,'1');marker(219,133,'2');marker(344,112,'3')
  caption(85,149,'Foxglove');caption(221,101,'Fernbell Trail');caption(344,90,'Walking Grove')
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
