/* Lanternfen's terrain is painted once. Signals, lanterns and reflected light follow the table state. */
function marshScenery(map){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=map.width*tile;c.height=map.height*tile
 const night=map.theme==='boardwalk'
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const ch=map.grid[y][x],i=x*tile,j=y*tile,water=ch==='~'
  const b=(a,d,w,h,color)=>box(g,i+a,j+d,w,h,color)
  b(0,0,24,24,water?(night?'#2c6269':'#438590'):(night?'#6f947a':'#91a978'))
  for(let k=0;k<6;k++){
   const a=(x*17+y*11+k*13)%21,d=(k*17+y*3+x*7)%22
   b(a,d,water?2+k:3,1,water?(night?'#487d80':'#68a3a3'):(night?'#9bb38a':'#b3bb80'))
  }
  if(water){
   const next=(dx,dy)=>map.grid[y+dy]?.[x+dx]
   if(next(0,-1)&&next(0,-1)!=='~'){b(0,0,24,4,'#365a60');b(0,4,24,1,'#a4bc9a')}
   if(next(-1,0)&&next(-1,0)!=='~')b(0,0,3,24,'#3c6262')
   if(next(0,1)&&next(0,1)!=='~')b(0,21,24,3,'#97b898')
   if((x*5+y*7)%13===1){
    b(3,16,11,3,'#548777');b(4,14,7,2,'#76a183');b(8,12,3,2,'#e2cba0')
   }
  }
  if(ch==='='||ch==='g'){
   b(0,0,24,24,'#4a4547')
   for(let p=0;p<24;p+=6){
    b(p,1,5,22,p%12?'#aa8464':'#bd9a70')
    b(p,1,1,21,'#dcc28b');b(p+3,4,1,5,'#8a6958')
   }
   b(0,0,24,1,'#6c6056');b(0,22,24,2,'#705746')
  }
  if(ch==='-'){
   b(0,2,24,19,'#b0a381')
   for(let a=2;a<22;a+=5)b(a,5+(a*x+y)%12,3,2,'#e4c89e')
  }
 }
 for(const o of map.decor??[])marshProp(g,o.kind,o.x*24+12,o.y*24+20)
 return c
}
function marshProp(g,kind,x,y){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 switch(kind){
 case 'reed':
  oval(g,x,y-1,11,4,'#315d5955')
  for(let n=0;n<6;n++){
   const a=n*4-11,j=8+(n*7)%15
   b(a,-j,2,j,n%2?'#78965c':'#49785b')
   b(a+2,-j+6,3,1,'#b4b375')
   if(n%2)b(a-1,-j-2,4,6,'#916c53')
  }
  break
 case 'net':
  b(-15,-28,3,27,'#6b564d');b(13,-27,3,25,'#6b564d');b(-15,-28,31,3,'#e6cd9a')
  for(let i=-10;i<14;i+=4){b(i,-24,1,19,'#d0c18b');b(-12,-i-15,25,1,'#d0c18b')}
  b(-15,-5,31,2,'#9d8967');break
 case 'boat':
  oval(g,x,y,24,7,'#264b55');oval(g,x,y-3,22,7,'#72474a');oval(g,x,y-4,20,5,'#c58c67')
  oval(g,x,y-5,15,4,'#594551');b(-9,-10,3,8,'#ebbd79');b(6,-10,3,8,'#edc98e');b(-18,-6,6,1,'#eac98b')
  break
 case 'bell':
  b(-10,-23,20,2,'#d4b984');b(-10,-23,2,22,'#554c4e');b(8,-23,2,22,'#554c4e')
  instrument(g,'bell',x,y+3);break
 case 'wheel':
  b(-15,-33,7,32,'#595050');b(9,-33,7,32,'#595050');oval(g,x,y-13,16,14,'#614954')
  oval(g,x,y-13,13,11,'#b38569');oval(g,x,y-13,10,8,'#416975')
  for(let a=-8;a<9;a+=8){b(a-1,-24,2,22,'#98725e');b(-12,a-14,24,2,'#98725e')}
  oval(g,x,y-13,4,4,'#dcad75');break
 case 'platform':
  b(-11,-15,22,13,'#55494d')
  for(let k=-10;k<10;k+=5)b(k,-14,4,10,'#ac8767')
  b(-10,-4,3,6,'#544750');b(8,-4,3,6,'#544750')
  oval(g,x,y-10,8,3,'#ceb17d');oval(g,x,y-11,5,1,'#89725c');break
 case 'hut':
  b(-42,-36,84,38,'#544653');b(-40,-35,80,34,'#927262')
  b(-12,-29,24,30,'#473f51');b(-9,-26,18,25,'#775463')
  for(const a of [-30,21]){b(a,-25,10,14,'#594e59');b(a+1,-24,8,10,'#f2c47d');b(a+4,-24,1,10,'#a2766a')}
  for(let k=0;k<10;k++){
   b(-21-2*k,-72+4*k,42+4*k,6,'#413d50')
   b(-19-2*k,-72+4*k,38+4*k,3,k%2?'#76947e':'#a8ae81')
  }
  b(-42,-33,84,4,'#514653');b(-3,-17,6,3,'#f9d598');break
 case 'dockpost': b(-3,-13,6,15,'#694b4d');b(-2,-13,4,3,'#c6a378');break
 case 'lantern_buoy':
  b(-4,-12,8,12,'#635365');b(0,-14,1,8,'#edd491');b(-3,-10,7,5,'#7d695b');break
 case 'crate': furniture(g,x,y,'boxes','#91644f','#daaa77');break
 }
}
function drawRoutePost(g,o,x,y){
 const fill=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 if(o.kind==='marsh_sign'){
  fill(-2,-15,4,16,'#7d5e50');fill(-10,-19,20,12,'#54424a')
  fill(-9,-18,18,9,'#ecd396')
  for(let n=-6;n<7;n+=4)fill(n,-15,2,4,'#927459')
 }else{
  fill(-11,-5,22,5,'#614c49')
  if(o.mode==='ferry'){
   fill(-10,-18,20,12,'#315e70');fill(-9,-17,18,2,'#a3d3ca')
   pixels(g,x-7,y-14,['w           w','wwwwwwwwwwwww',' wyyyyyyyyyw ','  wwwwwwwww  '],{w:'#fff4c2',y:'#65a9b4'})
  }else{
   fill(-8,-16,16,8,o.unlock?'#c9a06c':'#61877b');fill(-5,-13,10,2,'#fff1b7')
  }
 }
}
function marshGlow(g,x,y,power){
 oval(g,x,y,8,5,'#ffe98236')
 oval(g,x,y-1,power?4:3,power?4:2,power?'#fff2a3':'#f3c179')
 box(g,x-1,y-3,2,3,'#fff7ca')
}
function lanternScenery(g,map,t){
 if(!state)return
 const l=state.lantern
 if(map.id===world.outdoors||map.id==='reedcross'){
  const landing=map.id==='reedcross',x=landing?5*24:37*24,y=landing?9*24:27*24
  if(landing){
   marshProp(g,'boat',x-35,y-3)
   if(!state.discoveries.reedcross){
    for(let i=0;i<7;i++){
     const a=(i*67+Math.round(t/420))%111
     oval(g,19+a,61+i*58,35+i%3*7,6,'#dfebe633')
    }
   }
   if(l.dedication==='nest'){
    for(let i=0;i<6;i++)marshGlow(g,21*24+9*i,14*24-1+i%2*4,false)
   }
  }
  if(l.dedication==='boat'){
   if(!landing)marshProp(g,'boat',x-72,y+43)
   marshGlow(g,landing?x-32:x-67,landing?y-13:y+29,true)
  }
  label(g,x+10,y-11,state.discoveries.reedcross?'Reedcross':'Far landing','#4f4943','#f0dfaf')
 }
 if(map.id==='lamphut'){
  for(let i=0;i<5;i++){
   if(i<2||l.stage>=3)marshGlow(g,65+i*37,33,true)
  }
 }
 if(map.type==='exterior'&&map.region==='lanternfen'){
  for(const door of map.doors.filter(d=>d.unlock)){
   const x=door.x*24+12,y=door.y*24+11
   if(l.stamp)marshGlow(g,x-8,y,true)
   else{
    box(g,x-11,y-3,22,5,'#597472')
    for(const d of [-9,8])box(g,x+d,y-8,2,14,'#533f4c')
   }
  }
  if(map.id==='boardwalk'){
   for(let i=0;i<30;i++){
    const x=(i*91+Math.sin(t/1060+i)*5)% (map.width*24)
    const y=(i*61+Math.cos(t/940+i)*6)% (map.height*24)
    if(x>0&&y>0)box(g,Math.round(x),Math.round(y),2,2,i%3?'#e8d77a':'#c7e69e')
   }
   if(l.dedication==='nest'){
    for(let i=0;i<8;i++)marshGlow(g,20*24-3+i*9,10*24-5+Math.round(Math.sin(i)*6),i%2)
   }
   if(l.dedication==='boat'){
    marshProp(g,'boat',20*24,13*24)
    marshGlow(g,20*24-6,13*24-8,true)
   }
  }
 }
}
