const forestThemes=['foxglove','ferntrail','driftgrove']
const forestPalette={
 foxglove:['#a0bc71','#799950','#c4cf89','#c9a771','#ead4a0'],
 ferntrail:['#698e53','#487551','#90a963','#c1a774','#e6c999'],
 driftgrove:['#75a179','#4e806c','#a8bc8b','#baa57c','#e3c793']
}
function forestScenery(map){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=map.width*24;c.height=map.height*24
 const [grass,dark,light,path,sand]=forestPalette[map.theme]
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const ch=map.grid[y][x],u=x*24,v=y*24,w=ch==='~'||ch==='b'
  const b=(i,j,a,h,color)=>box(g,u+i,v+j,a,h,color)
  b(0,0,24,24,w?'#5e9f97':ch==='-'?path:grass)
  for(let k=0;k<9;k++){
   const a=(x*11+y*17+k*13)%21,d=(k*11+y*7+x*3)%22
   b(a,d,w?3+k%4:3,1,w?'#8dc2ac':ch==='-'?sand:k%2?light:dark)
  }
  if(w){
   if(!'~b'.includes(map.grid[y-1]?.[x]||'#'))b(0,0,24,3,'#396f6b')
   if(!'~b'.includes(map.grid[y+1]?.[x]||'#'))b(0,22,24,2,'#b8c395')
   if((x*9+y*5)%7===0){b(5,14,9,2,'#437e70');b(6,12,7,2,'#7aaa86')}
  }else if(ch==='='){
   b(0,5,24,15,'#8b6e4f')
   for(let k=1;k<24;k+=5)b(k,5,4,12,'#c7a57c')
   b(0,5,24,1,'#f1d79c')
  }else if(ch==='x'){
   b(1,15,22,7,'#64734f')
   b(4,17,16,3,'#b5a376')
  }else if(ch==='.'||ch==='+'){
   if((x*3+y*7)%9===0){
    b(6,16,1,4,dark);b(9,14,1,5,dark);b(11,17,2,2,light)
   }
   if((x*5+y*13)%11===2){b(11,8,2,2,'#eed29b');b(14,9,1,1,'#fff0b7')}
  }
 }
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  if(map.grid[y][x]==='T')forestTree(g,x*24+12,y*24+21,x*19+y*3,map.theme)
 }
 for(const prop of map.decor??[])forestProp(g,prop.kind,prop.x*24+12,prop.y*24+21)
 if(map.id==='foxglove'){
  const x=22*24+12,y=10*24+23
  box(g,x-46,y-46,92,47,'#ad975f');box(g,x-42,y-43,84,39,'#b8bd7f')
  for(let i=-39;i<42;i+=9){box(g,x+i,y-42,4,2,'#ebdaa3');box(g,x+i,y-4,4,2,'#ebdaa3')}
  for(const dx of [-38,35])for(let i=-40;i<-4;i+=8)box(g,x+dx,y+i,2,4,'#f0dea6')
  for(const dx of [-38,30])box(g,x+dx,y-12,9,8,'#8c7959')
  box(g,x-12,y-8,24,10,'#7f694e');box(g,x-10,y-8,20,7,'#d5b987')
  box(g,x-9,y-10,18,3,'#f5dda1')
 }
 return c
}
function forestTree(g,x,y,mix,theme){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 const shade=theme==='driftgrove'?'#315e56':'#376447'
 const face=theme==='driftgrove'?'#639478':'#719d55'
 const lit=theme==='foxglove'?'#b3c86b':'#93b773'
 const n=mix%4
 oval(g,x,y,13,3,'#2c533d80')
 b(-4,-21,8,22,'#684b44');b(-2,-19,3,17,'#a2815d')
 b(-9,-2,7,3,'#705a49');b(4,-2,8,3,'#705a49')
 oval(g,x-5,y-14-n,10,8,shade);oval(g,x+6,y-15,10,8,shade);oval(g,x,y-23,12,10,shade)
 oval(g,x-7,y-19-n,8,6,face);oval(g,x+5,y-18,8,6,face);oval(g,x,y-26,10,7,face)
 oval(g,x-3,y-29,6,3,lit)
 for(let i=0;i<7;i++)b(-10+(i*13+mix)%20,-17-(i*7+mix)%15,2,1,lit)
}
function forestPlant(g,kind,x,y){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 b(-1,-17,2,17,'#3c7049');b(-7,-7,7,3,'#68954e');b(1,-10,7,3,'#7ea75b')
 if(kind==='fern'){
  for(let j=0;j<5;j++){b(-2-j,-18+j*2,6+j,2,'#689c60');b(2+j,-16+j*2,4,2,'#a9c879')}
 }else if(kind==='spear'||kind==='foxglove'){
  for(let j=0;j<5;j++){
   oval(g,x+(j%2?-3:3),y-22+j*3,3,2,j%2?'#ba75be':'#9861aa')
   b(j%2?-4:3,-23+j*3,2,1,'#edb4d7')
  }
 }else{
  b(-1,-20,7,2,'#4f6d47');b(4,-19,2,4,'#42713f')
  oval(g,x+5,y-14,6,4,'#c39444');b(-2,-13,13,3,'#f6d473')
  b(3,-10,2,2,'#fff0b1')
 }
}
function forestHouse(g,x,y,boots=false){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 oval(g,x,y,38,5,'#32544688')
 b(-31,-36,62,35,'#624a3e');b(-28,-34,56,32,'#cdab74')
 for(let i=-24;i<27;i+=9)b(i,-32,2,29,'#987858')
 for(let j=0;j<9;j++){
  const wide=14+j*3
  b(-wide,-58+j*3,wide*2,4,'#625246')
  b(-wide+2,-58+j*3,wide*2-4,2,j%2?'#bc9760':'#d6b47a')
 }
 for(const dx of [-23,13]){
  b(dx,-25,10,11,'#655349');b(dx+1,-24,8,8,'#f5cc7f');b(dx+4,-25,2,10,'#9e8053')
 }
 b(-7,-24,14,23,'#69564e');b(-5,-21,10,19,'#8a6957');b(3,-10,2,2,'#ffdc79')
 b(-14,-2,28,5,'#715941');b(-13,-1,26,2,'#dcaf7a')
 if(boots)for(const i of [-12,-6]){b(i,-7,4,6,'#aa4d55');b(i-2,-3,6,2,'#ce6866')}
 for(const dx of [-30,30]){
  b(dx-4,-7,8,8,'#866347');b(dx-7,0,14,2,'#765940');b(dx-1,-6,2,5,'#c99366')
 }
}
function forestProp(g,kind,x,y){
 if(['fern','foxglove'].includes(kind))return forestPlant(g,kind,x,y)
 if(kind==='rootHouse')return forestHouse(g,x,y)
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 if(kind==='fence'){
  b(-12,-8,24,4,'#88674b');b(-12,-7,24,1,'#ccaa6a')
  for(const d of [-10,6])b(d,-13,4,15,'#a27e59')
 }else{
  b(-9,-9,18,10,'#805b46');oval(g,x,y-9,10,4,'#d0a376');oval(g,x-1,y-9,5,2,'#f1c08c')
  b(-11,-1,23,2,'#795e4a')
 }
}
function forestPost(g,x,y){
 box(g,x-2,y-18,4,18,'#735139')
 box(g,x-12,y-19,24,12,'#4c5540')
 box(g,x-11,y-18,22,9,'#e4c686')
 for(let i=0;i<6;i++)box(g,x-7+i,y-15-Math.floor(i/2),1,2,'#65734e')
 box(g,x-5,y-14,14,2,'#65734e')
}
let briarArchAt=-Infinity
function forestArch(g,x,y,open,time=0){
 const bark='#3f5248',light=open?'#91c26c':'#888058'
 const bloom=open&&time?Math.max(0,Math.min(1,(time-briarArchAt)/800)):Number(open)
 for(let i=0;i<5;i++){
  const w=13-i*2
  box(g,x-w,y-8-i*5,w*2,6,bark)
  box(g,x-w+1,y-8-i*5,w*2-2,2,light)
 }
 if(open){
  const opening=Math.max(1,Math.round(7*bloom))
  box(g,x-opening,y-18,opening*2,20,'#bdde8a')
  if(bloom>.5)box(g,x-4,y-20,8,4,'#d3e2a3')
  if(bloom>.7)for(const dx of [-11,9]){
   box(g,x+dx,y-25,3,5,'#d68ac4');box(g,x+dx+1,y-24,2,2,'#ffe296')
  }
 }else{
  for(let i=-9;i<11;i+=5)box(g,x+i,y-14,2,15,'#a18568')
 }
}
function forestObject(g,o,x,y){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 switch(o.kind){
 case 'briar_sign':forestPost(g,x,y);break
 case 'briar_leaf':
  b(-9,-8,18,9,'#896749');b(-8,-11,16,9,'#fbdf9e')
  b(-2,-9,6,3,'#7c9c60');b(0,-8,3,4,'#669458');break
 case 'briar_pella':
  if(state?.briarwood.stamp){
   trainer(g,x,y,5);b(-6,-2,5,3,'#9c624b');b(2,-2,5,3,'#9c624b')
  }else{
   trainer(g,x,y+3,5);b(-9,2,19,3,'#876749');b(-5,-1,4,3,'#f1c383');b(2,-1,4,3,'#f1c383')
  }
  break
 case 'briar_plant':forestPlant(g,o.plant,x,y);break
 case 'briar_tracks': break
 case 'briar_house': break
 case 'briar_choir':
  oval(g,x,y-11,13,8,'#574c4b');oval(g,x,y-14,11,7,'#a68161')
  for(const i of [-7,6])b(i,-14,2,3,'#3b574a')
  b(-4,-8,8,2,'#775d4a');b(-12,-20,15,5,'#6f9a61')
  b(4,-21,5,4,'#90bd73');break
 case 'briar_stall':
  if(o.id==='town_bell'){
   b(-11,-25,4,25,'#755843');b(8,-25,4,25,'#755843');b(-12,-27,25,4,'#9e7554')
   b(-1,-23,2,5,'#795a43');b(-4,-18,8,2,'#ad8244');b(-6,-16,12,7,'#d6a447')
   b(-3,-15,2,5,'#f6d88c');b(-8,-9,16,3,'#edc66b');b(-1,-6,3,2,'#775247')
   break
  }
  b(-17,-22,34,7,'#684f49')
  for(let i=-16;i<16;i+=4)b(i,-22,4,6,i%8?'#f6dba1':'#b67aa5')
  for(const i of [-14,12])b(i,-16,3,14,'#6d5b48')
  b(-16,-7,32,7,'#8e6e53');b(-15,-7,30,2,'#e9b67d')
  for(const i of [-9,0,8])b(i,-10,4,3,'#d1b075')
  if(o.id==='briar_cart')for(const i of [-12,12])oval(g,x+i,y+1,5,4,'#664a4e')
  break
 default:
  oval(g,x,y-4,8,5,'#6f8879');b(-5,-8,8,2,'#afc287');b(1,-10,4,2,'#a5b89c')
 }
}
function forestOverlay(g,map,t){
 if(map.id===world.outdoors){
  if(!state?.briarwood.stamp)forestArch(g,3*24+12,10*24+21,false)
  return
 }
 if(map.id==='foxglove'&&state?.briarwood.choice==='stream'){
  for(let i=0;i<6;i++)forestPlant(g,i%2?'foxglove':'bell',9*24+i*8,10*24+24)
 }
 if(map.id==='ferntrail'){
  for(const o of map.objects.filter(o=>o.kind==='briar_tracks')){
   const large=o.trail==='stump'
   if(large)forestProp(g,'stump',o.x*24+22,o.y*24+14)
   for(const [dx,dy] of o.prints){
    const x=o.x*24+12+dx,y=o.y*24+15+dy
    oval(g,x,y,large?4:3,large?5:4,'#815c47')
    for(let i=-3;i<4;i+=3)oval(g,x+i,y-(large?5:4),1,1,'#815c47')
   }
  }
 }
 if(map.id==='driftgrove'){
  const sway=Math.round(Math.sin(t/1700)*2)
  if(!state?.briarwood.stamp)forestArch(g,2*24+12,10*24+21,false)
  forestHouse(g,24*24+12+sway,10*24+16,!state?.briarwood.stamp)
  for(const x of [5,7,10])forestTree(g,x*24+12+sway,5*24,x,'driftgrove')
  if(state?.briarwood.choice==='stream'){
   for(let x=13*24;x<16*24;x+=6){
    box(g,x,9*24+3,6,19,'#5f6c4d');box(g,x,9*24+5,4,15,'#967958');box(g,x+1,9*24+5,1,15,'#c1a66f')
   }
  }
  if(state?.briarwood.choice==='seasons'){
   for(let i=0;i<7;i++){
    const x=9*24+i*25+sway,y=7*24+(i%2)*4
    oval(g,x,y+2,7,4,'#ffdc8655');box(g,x-1,y-2,3,4,'#ffe391')
   }
  }
 }
}
function thimbleSprite(g,x,y,pose=0){
 pixels(g,x-10,y-17-Number(pose===2),[
  '      kk    kk      ','     keekk kkee k   ','    keeekkkeekkk    ',
  '    kedeedk edek    ','     kbbaabbbkk     ','    kbbgagbgbbk     ',
  '    kkaaaaaakk      ','   kaaaaaaaaak      ','  kaakaakaaaaakk    ',
  '  kkaawaawaaaawkk   ','  kaddaaaaaawwwdk   ',' kdaawwddddwwddk k  ',
  ' kdkkkdwwwwddkddk   ','  kkkkkkkkkkkkkk    '
 ],{k:'#373241',e:'#d69e87',d:'#92614e',b:'#805c4b',g:'#b98a65',a:'#dda975',w:'#fae5b3'})
}
