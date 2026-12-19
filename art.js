/* Original pixel art. World positions are in tiles, the scene uses 24 pixels per tile. */
const tile=24, ink='#283142'
const outfits=['#ed634a','#388fce','#f8b840','#9d73df','#42a887','#f082ad']
const fur=['#81c844','#fa8743','#59bde1','#d99150','#83ce68','#b098ed','#9c9294','#57cddb','#f4b54d']
const shade=['#3c9540','#c8453a','#3d79bc','#934033','#329375','#7951ac','#686074','#377fc2','#df604a']
const names=['Fern','Flame','Brook','Berry','Moss','Plum']
function pixels(g,x,y,lines,pal,flip=false){
 for(let j=0;j<lines.length;j++)for(let i=0;i<lines[j].length;i++){
  let col=pal[lines[j][i]]
  if(col){g.fillStyle=col;g.fillRect(x+(flip?lines[j].length-1-i:i),y+j,1,1)}
 }
}
function box(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function oval(g,x,y,w,h,c){
 for(let k=-h;k<=h;k++){let a=Math.round(w*Math.sqrt(1-k*k/((h+.25)**2)));box(g,x-a,y+k,a*2+1,1,c)}
}
function shadow(g,x,y,w=8){oval(g,x,y,w,2,'#143d5140')}
function trainer(g,x,y,i,face='S',step=0){
 const pal={k:ink,c:outfits[i],d:['#b93536','#2759a3','#df712e','#6548ba','#1d7569','#c54879'][i],
 a:['#ffc595','#bb704e','#8e4a34','#ffcfad','#ce825a','#ffc594'][i],h:['#613537','#322937','#372334','#a45a36','#422b28','#633a52'][i],w:'#fff9de',s:'#e6996a',b:'#344968',t:'#fac960'}
 const back=face==='N',side=face==='W'||face==='E'
 let top=['     kkkkkk     ','   kkcccccckk   ','  kccwwcccccck  ','  kcwwccccccck  ',' kccccccwwcccck ',' kccccccwwcccck ',' kddddddddddddkk','kkhhhhkkkkkkkkkk']
 if(back)top=top.slice(0,4).concat([' kcccccccccccck ',' kccccckkkkccck ',' kddddkhhhhkddk ',' khhhhhhhhhhhhk '])
 const front=[' khhhaaaahhaaak ',' khhaakaaaakak  ',' kahaakaaaakak  ',' kahaaaaaaaaak  ','  khhaawwwaak   ','   kkkaaaaakk   ']
 if(side)top[6]=' kddddddddddddkkk'
 const mid=back?[' khhhhhhhhhhhhk ',' khhhhhhhhhhhhk ',' khhhhhhhhhhhhk ','  khhhhhhhhhhk  ','  kkhhhhhhhhkk  ','   kkkkkkkkkk   ']:side?[' khhhhhhaaaaak  ',' khhhhhhaaakak  ',' kahhhhaaaakak  ',' kahhhhaaaaaaak ','  khhhaaaawwak  ','   kkkaaaaakk   ']:front
 const body=back?['  kcckttttkcck  ','  kckttttttkck  ','  kwktwwwttkwk  ','  kakttddttkak  ','  kkkddddddkkk  ']:['  kcctcwwctcck  ','  kcdtcwwctdck  ','  kwwtcwwctwwk  ','  kakdcwwcdkak  ','  kkkbbbbbbkkk  ']
 const feet=step%2?['    kbbkkbbk    ','    kwwkkbbk    ','    kkkk kwwk   ','         kkkk   ']:['    kbbkkbbk    ','    kbbkkbbk    ','   kwwwkkwwwk   ','   kkkkkkkkkk   ']
 pixels(g,x-8,y-22-(step%2),[...top,...mid,...body,...feet],pal,face==='W')
}
function critter(g,x,y,i,bounce=0){
 if(world.catalog[i]?.key==='thimble'){thimbleSprite(g,x,y,bounce);return}
 if(world.catalog[i]?.key==='wick'){
  const h=Math.max(0,bounce-1)
  shadow(g,x,y,8)
  pixels(g,x-9,y-13-h,[
   '     kkkkk        ','   kkgggggkk      ','  kggllhggggk k k ','  kgllgggdlkk kyk ',
   ' kgllghhgdkgkkkyk ',' kglhgggddkgckyck ',' kglgddgddkcacyck ',
   '  kgdddddkcccccck ',' kkkkkkkkcccccck  ',' kcccccccccccck   ','  kkkkkkkkkkkk    '
  ],{k:'#293343',g:'#e2ad55',l:'#ffe68d',h:'#fff2bf',d:'#bb6e4a',c:'#83c2a7',y:'#48666e',a:'#e5e795'})
  return
 }
 const p={k:ink,c:fur[i],d:shade[i],w:'#fff8d8',a:'#ffd25b',p:'#ff99a2',s:'#fff'}
 const ears=[
 ['   kk     kk   ','  kcck   kcck  ','  kcck   kcck  ','  kdckkkkcdk   '],
 ['  k         k  ',' kck       kck ',' kcwkk   kkwck ',' kccwkkkkkwcck '],
 ['       kk      ','    kkkaak     ','   kccackk     ','    kccckk     '],
 ['  kkk     kkk  ',' kdddk   kdddk ',' kdddkkkkddddk ',' kddcccccccddk '],
 ['               ','  kkk     kkk  ',' kcsc kkk kcsk ',' kccckccckccck '],
 ['   k       k   ',' k  k     k  k ',' kkkckkkkckkkk ',' kwwcccccccwwk '],
 ['               ','    kkkkkk     ','   kcccwcckk   ','  kccccccccck  '],
 ['       kk      ','      kssk     ','     kccck     ','   kkccccckk   '],
 ['       a       ','  k   aaa   k  ',' kckkkkakkkkck ',' kccccccccccck ']
 ][i]
 const face=['  kcccsccccck  ',' kccwcccccwcck ',' kcckccccckcck ',' kcckccccckcck ',' kcpcwwkwwcpck ',' kdccwwwwwccdk ','  kdcwwwwwcdk  ','  kddcwwwcddk  ','   kcckkkcck   ','   kkk   kkk   ']
 if(i===2)face[4]=' kcpccaaaccpck '
 if(i===5||i===2){oval(g,x-7,y-5-bounce,3,4,ink);oval(g,x+7,y-5-bounce,3,4,ink);oval(g,x-7,y-5-bounce,2,3,p.w);oval(g,x+7,y-5-bounce,2,3,p.w)}
 pixels(g,x-7,y-13-bounce,[...ears,...face],p)
}
function portrait(type,i,size=56){
 let c=document.createElement('canvas');c.width=28;c.height=28;c.style.width=size+'px';c.style.height=size+'px'
 let g=c.getContext('2d');shadow(g,14,25)
 if(type==='hero')trainer(g,14,25,i);else critter(g,14,22,i)
 return c.toDataURL()
}
function scenery(w){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=w.grid[0].length*tile;c.height=w.grid.length*tile
 let seed=3091
 function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
 const b=(x,y,u,v,t)=>box(g,x,y,u,v,t),o=(x,y,u,v,t)=>oval(g,x,y,u,v,t)
 function flower(x,y,color){
 b(x,y,1,4,'#418854');b(x-2,y+2,2,1,'#4c9956');b(x-1,y-1,3,3,color);b(x-2,y,5,1,color);b(x,y-2,1,5,color);b(x,y,1,1,'#ffa934')
 }
 function tuft(x,y,l,d){b(x,y,3,1,d);b(x-1,y-2,1,2,d);b(x+2,y-3,1,3,d);b(x+3,y-1,1,1,l);b(x,y-2,1,2,l)}
 function tree(x,y){
 const a=rand(3),d=['#235958','#265654','#2b5c56'][a],s=['#247452','#2f805b','#367049'][a],m=['#47a652','#55ac5c','#7db343'][a],l=['#86cc50','#91ce68','#b2d74b'][a],h=['#b8e668','#b0e775','#deea6c'][a]
 o(x,y-1,13,4,'#327a5559');b(x-4,y-15,9,16,'#483a3c');b(x-2,y-9,5,9,'#9e603f');b(x-2,y-9,2,8,'#db9050')
 o(x,y-14,13,8,d);o(x,y-19,12,9,d);o(x,y-24,9,8,d);o(x,y-28,6,5,d)
 o(x,y-16,12,8,s);o(x,y-20,11,8,s);o(x,y-24,8,8,m)
 for(let [i,j,v] of [[-7,-16,5],[0,-15,6],[7,-17,5],[-5,-22,6],[4,-22,6],[0,-27,6]]){
   o(x+i,y+j,v,4,m);o(x+i-1,y+j-2,v-1,3,l);b(x+i-2,y+j-5,4,2,l);b(x+i-3,y+j-4,3,1,h)
   for(let k=0;k<4;k++)b(x+i+rand(8)-5,y+j+rand(5)-2,2,1,k%2?s:l)
 }
 }
 function cottage(x,y,r){
 let edge='#503437',wall='#f8d695',wood='#945439',shadow='#c38a56',light='#fff0b6'
 let [dark,mid,lit]=[['#963948','#df5545','#ff9061'],['#30597a','#418fa0','#80c9c7'],['#ac5433','#ee9142','#ffd065']][r]
 // Broad tiled roof with dormer, timber framing, windows and flower boxes.
 o(x,y-2,59,7,'#264d4736')
 b(x-53,y-48,106,49,edge);b(x-50,y-46,100,44,wall)
 b(x-50,y-40,100,10,shadow);b(x-50,y-30,100,3,light)
 for(let dx of [-50,-18,14,46]){b(x+dx,y-32,4,32,wood);b(x+dx,y-32,1,30,'#ffc574')}
 b(x-51,y-5,102,5,wood)
 for(let dx of [-42,23]){
  b(x+dx,y-25,20,19,edge);b(x+dx+2,y-23,16,15,'#54809a');b(x+dx+3,y-20,14,12,'#88cbce')
  b(x+dx+4,y-20,2,6,'#d6f5dc');b(x+dx+8,y-23,3,16,wood);b(x+dx+1,y-16,18,2,wood)
  b(x+dx-2,y-8,24,5,edge);b(x+dx,y-7,20,3,'#c56e40')
  for(let j=0;j<5;j++)flower(x+dx+2+j*4,y-11+rand(3),j%2?'#fff3ac':'#ff7184')
 }
 b(x-11,y-27,22,28,edge);b(x-8,y-25,16,24,wood);b(x-6,y-23,12,20,'#ba6942')
 b(x-5,y-22,10,9,edge);b(x-4,y-21,8,7,'#97d6cb');b(x+4,y-10,3,3,'#ffdf61')
 b(x-14,y,28,4,edge);b(x-13,y,26,2,'#deb58c')
 b(x+27,y-83,16,26,edge);b(x+29,y-81,12,22,'#cf855e');b(x+25,y-85,20,6,edge);b(x+26,y-84,18,3,'#ffc782')
 for(let j=0;j<7;j++){
   let xx=x-42-j*3,yy=y-74+j*6,ww=84+j*6
   b(xx-2,yy,ww+4,9,edge);b(xx,yy,ww,6,mid);b(xx,yy,ww,2,lit);b(xx,yy+5,ww,1,dark)
   for(let z=1;z<ww-2;z+=10){b(xx+z,yy,1,5,dark);b(xx+z+1,yy+1,2,2,lit)}
 }
 b(x-43,y-77,86,5,edge);b(x-42,y-76,84,3,lit)
 for(let j=0;j<16;j++){
  b(x-2-j,y-59+j,5+j*2,3,edge);if(j>2)b(x+1-j,y-59+j,2*j-1,2,wall)
 }
 b(x-6,y-50,13,11,edge);b(x-4,y-48,9,7,'#7bc6c2');b(x,y-48,1,7,wood)
 if(r==2)for(let j=0;j<8;j++){b(x-24+j*6,y-33,6,7,j%2?'#ffefbb':'#f25b52');o(x-21+j*6,y-26,3,2,j%2?'#ffefbb':'#f25b52')}
 }
 for(let j=0;j<w.grid.length;j++)for(let i=0;i<w.grid[j].length;i++){
  const t=w.grid[j][i],x=i*tile,y=j*tile
  const water=t==='~'||t==='=',road=t==='-'||t==='X'
  b(x,y,tile,tile,water?'#4db7cc':road?'#f0cc88':'#98cf61')
  for(let a=0;a<15;a++){
   let u=x+rand(22),v=y+rand(23)
   if(water)b(u,v,rand(5)+1,1,a%2?'#66ced6':'#41a6c5')
   else if(road)b(u,v,rand(3)+1,rand(2)+1,a%2?'#e8ba78':'#ffe09a')
   else b(u,v,rand(3)+1,rand(3)+1,a%2?'#8cc45b':'#a9da6c')
  }
  if(!water&&!road){
    for(let z=0;z<(t===','?15:2);z++)tuft(x+2+rand(18),y+4+rand(19),t===','?'#90da61':'#c4e66d',t===','?'#388953':'#73b74f')
    if(rand(4)===0)for(let z=0;z<3;z++)flower(x+4+rand(16),y+4+rand(17),['#fffbe7','#ff8795','#ffdf48'][rand(3)])
  }
  if(road||water)for(let [dx,dy] of [[0,-1],[-1,0],[0,1],[1,0]]){
   let nb=w.grid[j+dy]?.[i+dx]
   if((water?'~=':'-X=H').includes(nb))continue
   for(let n=0;n<24;n+=2){
    let k=rand(4)+1
    let xx=dx===1?x+24-k:dx===-1?x:x+n,yy=dy===1?y+24-k:dy===-1?y:y+n
    b(xx,yy,dx?k:2,dy?k:2,water?'#327e84':'#cebb6d')
    b(xx-dx,yy-dy,dx?1:2,dy?1:2,water?'#acf0d8':'#b5cb67')
   }
  }
  if(t==='='){
   for(let d=0;d<24;d+=6){b(x+d,y,6,24,'#794738');b(x+d+1,y,5,23,'#ce8855');b(x+d+1,y,1,24,'#efb96a')}
   for(let k of [0,22])if(w.grid[j+(k?1:-1)]?.[i]!=='='){b(x,y+k,24,2,'#553636');b(x+10,y+k-4,5,6,'#764338');b(x+10,y+k-4,5,2,'#efc27e')}
  }
 }
 for(let j=0;j<w.grid.length;j++)for(let i=0;i<w.grid[j].length;i++){
  const x=i*tile,y=j*tile,t=w.grid[j][i]
  if(t==='T')tree(x+12+rand(3)-1,y+21)
  if(t==='F'){
    b(x,y+10,24,9,'#724434');b(x,y+11,24,3,'#e19d64');b(x,y+15,24,2,'#c77945')
    for(let a of [3,15]){b(x+a,y+6,6,16,'#774433');b(x+a+1,y+7,4,13,'#df9863');b(x+a+1,y+7,4,2,'#ffdb92')}
  }
  for(const {anchor} of w.doors)if(anchor?.[0]===i&&anchor[1]===j)cottage(x+12,y+22,anchor[2])
 }
 return c
}
function drawObject(g,o,x,y,t){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 shadow(g,x,y)
 if(o.kind.startsWith('briar_')){forestObject(g,o,x,y);return}
 if(o.unlock==='briarwood_arch'){forestArch(g,x,y,true,t);return}
 if(o.mode==='road'&&(world.maps[o.map].region==='briarwood'||world.maps[o.to].region==='briarwood')){
  forestPost(g,x,y);return
 }
 switch(o.kind==='story'||o.kind==='sign'?o.id:o.kind){
 case 'scout': case 'ferry':trainer(g,x,y,o.s);break
 case 'log':
  b(-13,-13,26,13,'#693339');b(-12,-12,24,10,'#cf4f37');b(-12,-11,24,2,'#f8814d')
  b(-7,-6,12,2,'#a03332');oval(g,x+9,y-7,5,6,'#743735');oval(g,x+9,y-7,4,5,'#ffbd6c');b(8,-9,3,5,'#ac4933')
  b(-5,-17,5,6,'#8e3a2a');b(-9,-19,6,3,'#458749');break
 case 'well':
  oval(g,x,y-6,12,7,ink);oval(g,x,y-8,11,6,'#b3af96');oval(g,x,y-9,8,4,'#31576b');oval(g,x,y-8,7,3,'#44bacf')
  for(let n of [-10,8])b(n,-24,3,16,'#784638')
  for(let n=0;n<6;n++)b(-8-n,-27+n,16+2*n,2,n%2?'#97473a':'#df6949')
  break
 case 'hill':
  b(-9,-4,18,4,ink);b(-7,-7,14,4,'#9686aa');b(-4,-19,8,13,'#695a8b')
  pixels(g,x-5,y-26,['     a     ','    awa    ','    awa    ','aaawwwwwaaa',' awawwwawa ','  awwwwwa  ','   awwwa   ','   awawa   ','  aaa aaa  '],{a:'#f4943e',w:'#fff49b'});break
 case 'pantry_sign':case 'sign':
  b(-2,-16,4,16,'#804432');b(-11,-19,22,13,'#593537');b(-10,-18,20,10,'#ffc477')
  if(o.id==='pantry_sign'){oval(g,x,y-12,4,3,'#ed454c');b(0,-18,4,3,'#427d39')}
  else{b(-6,-14,11,2,ink);b(3,-16,2,6,ink);b(5,-15,2,4,ink)}break
 case 'door':
  if(o.mode==='ferry'||o.mode==='road')drawRoutePost(g,o,x,y)
  else drawDoor(g,o,x,y)
  break
 case 'nella': trainer(g,x,y,4);b(-8,-22,15,2,'#d8bd80');break
 case 'iona': trainer(g,x,y,5);b(-6,-20,12,2,'#ffca79');break
 case 'marsh_sign':drawRoutePost(g,o,x,y);break
 case 'letter':
  b(-8,-7,16,9,'#483c41');b(-7,-7,14,7,'#fff0bc');b(-1,-3,3,3,'#b94f55');break
 case 'lamps':case 'nest':break
 case 'leader':
  trainer(g,x,y,3);b(-7,-21,14,2,'#f6c763');break
 case 'shop':
  trainer(g,x,y-8,4)
  furniture(g,x,y,'counter','#854633','#ffbb73')
  b(-6,-6,3,2,'#fff2a0');b(-1,-6,3,2,'#cb523e');b(5,-5,3,3,'#41734b');break
 case 'rhythm':
  trainer(g,x,y,1);instrument(g,'drum',x+14,y+3);break
 case 'instrument':instrument(g,o.id,x,y);break
 case 'board': case 'books': case 'ferrylog': case 'cargo':break
 case 'wild':case 'pond':
  if(world.catalog[o.s]?.key==='wick'){
   const offset=Math.round(3*Math.sin(t/2100))
   oval(g,x+offset-3,y-8,8,5,'#ffdb7544')
   critter(g,x+offset,y,o.s,1)
  }else if(world.catalog[o.s]?.key==='thimble'){
   critter(g,x+Math.round(Math.sin(t/950)*2),y,o.s,Math.round(1+Math.sin(t/560)))
  }else critter(g,x,y,o.s,Math.round(1+Math.sin(t/270+x*.03)))
  break
 }
}
function label(g,x,y,txt,col=ink,bg='#fff9db'){
 g.font='bold 10px sans-serif';g.textAlign='center'
 let a=Math.ceil(g.measureText(txt).width/2)+4
 box(g,x-a,y-10,a*2,13,bg);box(g,x-a+2,y-11,a*2-4,15,bg)
 g.fillStyle=col;g.fillText(txt,x,y)
}
function drawMarker(g,x,y,t){
 y+=Math.round(1.5*Math.sin(t/220))
 pixels(g,x-5,y-14,['  kkkkkkk  ',' kyyyyyyyk ','kyyykkkyyyk','kyyykkkyyyk','kyyykkkyyyk','kyyykkkyyyk','kyyyykyyyyk','kyyyyyyyyyk','kyyykkkyyyk',' kyykkkyyk ','  kyyyyyk  ','   kyyyk   ','    kyk    ','     k     '],{k:ink,y:'#ffda50'})
}

function outdoorEffects(g,t,bg,map){
 for(let k=0;k<65;k++){
  const x=32*tile+(k*41+Math.floor(t/160))%93,y=(k*119)%bg.height
  if(map.grid[Math.floor(y/tile)]?.[Math.floor(x/tile)]==='~')box(g,x,y,3,1,'#aff6e6')
 }
}
const roomColors={
 lodge:   ['#263b33','#455344','#bac07b','#816043','#b58a58','#eccb89','#527751','#d8d494'],
 music:   ['#282338','#573850','#c27e88','#4d3956','#86647c','#ddae9a','#9f495f','#ffd482'],
 pantry:  ['#263d42','#346467','#95cab5','#7c6553','#cba876','#f8e1a6','#488779','#fff1bb'],
 boats:   ['#203b46','#375b65','#82a4a8','#68504b','#ab8064','#d2b187','#377c8f','#bdd7c6'],
 library: ['#373147','#665271','#b9a7ad','#6b5249','#a17a63','#d6b58b','#665a8d','#edd2ab'],
 lamphut: ['#292739','#654955','#cc8d72','#54434b','#af7960','#e8ad77','#537d77','#e9d396'],
 workshop:['#3f302a','#6c4936','#d49163','#6d4736','#ab724d','#e5b676','#597481','#fde1a8']
}
function roomPalette(theme){
 const [border,wall,plaster,wood,floor,light,rug,trim]=roomColors[theme]
 return {border,wall,plaster,wood,floor,light,rug,trim}
}
function roomScenery(map){
 const c=document.createElement('canvas'),g=c.getContext('2d'),p=roomPalette(map.theme)
 c.width=map.width*tile;c.height=map.height*tile
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const ch=map.grid[y][x],i=x*tile,j=y*tile
  const b=(dx,dy,w,h,color)=>box(g,i+dx,j+dy,w,h,color)
  const light=(x+y)%2===0
  b(0,0,24,24,p.floor)
  if(map.theme==='pantry'){
   b(1,1,22,22,light?'#edd7a2':'#a4c3a4')
   b(2,2,20,1,light?'#fff0b9':'#c1dac0')
   b(11,11,2,2,light?'#c5a17c':'#82a791')
  }else{
   for(let k=0;k<24;k+=8){
    b(0,k,24,1,p.wood)
    b((x*11+y*5+k*3)%19,k+3,5,1,p.light)
    b((x*13+k*3)%23,k+1,1,7,p.wood)
   }
  }
  if(ch==='#'){
   b(0,0,24,24,p.wall)
   if(y===0){
    b(0,3,24,11,p.plaster);b(0,4,24,1,p.light);b(0,14,24,2,p.wood)
    for(let k=2;k<23;k+=6)b(k,17,1,5,p.plaster)
   }
   if(x===0||x===map.width-1){b(x===0?19:0,0,5,24,p.wood);b(x===0?19:4,0,1,24,p.light)}
   if(y===map.height-1)b(0,0,24,3,p.light)
   b(0,22,24,2,p.border)
  }
  if(ch==='r'||ch==='e'){
   b(1,1,22,22,p.trim);b(2,2,20,20,p.rug)
   for(let k=3;k<22;k+=6){b(k,4,2,1,p.trim);b(k,19,2,1,p.trim)}
   b(11,8,2,8,p.trim);b(9,10,6,4,p.trim);b(11,11,2,2,p.rug)
  }
  if(ch==='s'){
   b(0,0,24,24,'#8d5262')
   b(0,22,24,2,'#e5a77d')
   for(let k=1;k<23;k+=7)b(k,8+(x+y)%7,4,1,'#d88686')
   if(y===3){b(0,20,24,4,'#542f47');b(0,20,24,1,p.trim)}
  }
  if(ch==='~'){
   b(0,0,24,24,'#3f8194');b(21,0,3,24,'#284950')
   for(let k=0;k<15;k+=5)b((x*3+y*7+k)%17,k+4,5,1,'#8fc4bf')
  }
  if(ch==='x'){
   const type={
    lodge:y===1?'board':'chest',
    music:y<2?'curtain':'stool',
    pantry:y===3?'counter':y===5||y===6?'basket':'shelf',
    boats:y===1?'desk':'boxes',
    library:y===4?'desk':y===7?'planter':'shelf',
    workshop:y===1?'bench':'drumstack',
    lamphut:y===1?'shelf':x===1?'chest':'basket'
   }[map.theme]
   furniture(g,i+12,j+22,type,p.wood,p.light)
  }
 }
 const b=(x,y,w,h,c)=>box(g,x,y,w,h,c)
 if(map.theme==='music'){
  const x=map.width*tile/2
  b(x-62,2,124,17,'#432e4b');b(x-60,2,120,2,'#e7a47c')
  for(let i=-58;i<59;i+=7){b(x+i,4,5,11,i%2?'#ab525e':'#883f54');b(x+i,15,5,2,'#efab7a')}
  for(const dx of [-39,0,39]){
   b(x+dx-4,21,9,6,'#573850');b(x+dx-3,21,7,3,'#ffdf95')
  }
 }
 if(map.theme==='pantry'){
  for(let i=0;i<18;i++){
   b(45+i*8,28,8,11,i%2?'#ffefbe':'#d85853')
   b(46+i*8,38,6,3,i%2?'#e4c78e':'#9a383b')
  }
 }
 if(map.theme==='boats'){
  for(let j=0;j<2;j++){
   oval(g,46,48+j*51,20,8,'#244857');oval(g,46,46+j*51,19,6,'#dc9a5a')
   oval(g,46,46+j*51,14,4,'#694641');b(39,42+j*51,3,8,'#f2bd75');b(49,42+j*51,3,8,'#f2bd75')
  }
 }
 if(map.theme==='library'){
  for(let j=0;j<3;j++){
   const x=99+j*21
   b(x,23,11,14,'#f6db9d');b(x+1,24,9,12,'#fff3c2')
   b(x+4,27,4,3,j===1?'#be4b55':'#588365');b(x+3,30,3,3,j===1?'#be4b55':'#588365')
  }
 }
 if(map.theme==='lodge'){
  b(102,22,60,26,'#60432f');b(104,23,56,21,'#efd998')
  b(111,34,31,3,'#64926a');b(132,28,3,9,'#64926a');b(141,29,12,2,'#c65a40')
  b(151,26,2,8,'#c65a40');b(109,29,3,3,'#de9b53')
 }
 if(map.theme==='lamphut'){
  b(58,5,191,6,'#3a3341')
  for(let i=0;i<5;i++){
   b(65+i*37,9,1,21,'#493442')
   b(59+i*37,27,13,13,'#513344')
  }
  for(const x of [34,253]){
   b(x,45,12,17,'#263b47');b(x+1,46,10,10,'#83a58e')
   b(x+4,48,6,7,'#455b67');b(x+6,43,2,10,'#6e7c73')
  }
  b(264,70,22,23,'#4c3740');b(266,71,18,20,'#9a5b4d')
  b(270,77,10,12,'#402d3a');b(273,82,4,6,'#ef975d')
 }
 if(map.theme==='workshop'){
  for(let j=0;j<3;j++){
   const x=25+j*16
   b(x,5,2,13,'#f6bd80');b(x+2,14,4,3,'#fff0b4')
  }
 }
 return c
}
function furniture(g,x,y,type,dark,light){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 shadow(g,x,y,10)
 if(type==='curtain'){
  for(let i=-12;i<12;i+=4){b(i,-22,4,21,i%8?'#c45d70':'#9c4a66');b(i+1,-20,1,17,'#da7c83')}
  b(-12,-4,24,2,'#eebb77')
  return
 }
 if(type==='drumstack'||type==='stool'){
  instrument(g,'drum',x,y-1)
  return
 }
 const tall=type==='shelf'||type==='board'
 const top=tall?-21:-11
 b(-11,top,22,-top,ink);b(-10,top+1,20,-top-3,dark);b(-10,top+1,20,3,light)
 if(type==='shelf'){
  for(let j of [-16,-8]){
   for(let k=-8;k<9;k+=4)b(k,j,3,5,['#c96a68','#7ab58d','#eba75b','#879ac1'][(x+y+k+8)%4])
   b(-10,j+5,20,1,light)
  }
 }else if(type==='planter'||type==='basket'){
  for(let k=-7;k<9;k+=5){
   b(k,-13+k%3,5,5,type==='planter'?'#6d9e5e':'#d8754a')
   b(k+1,-14+k%3,3,2,type==='planter'?'#a6bf70':'#77a35b')
  }
 }else if(type==='counter'){
  b(-11,-10,22,4,light);b(-10,-4,20,2,'#c77d57')
 }else{
  b(-8,top+6,16,2,light);b(-2,-5,4,2,'#fff1b0')
 }
}
function instrument(g,id,x,y){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 if(id==='drum'){
  b(-9,-12,18,10,ink);b(-8,-11,16,8,'#a74b47')
  for(let k=-7;k<7;k+=5)b(k,-10,2,7,'#e3a26b')
  oval(g,x,y-12,10,4,ink);oval(g,x,y-13,8,3,'#ffe3a4')
 }else if(id==='bell'){
  b(-10,-3,20,3,'#482f40');b(-9,-19,2,17,'#b57c5f');b(7,-19,2,17,'#b57c5f');b(-9,-20,18,2,'#ffc784')
  b(-1,-18,2,5,ink);oval(g,x,y-10,5,5,'#dda351');b(-7,-8,14,3,'#ffe184');b(-1,-5,3,2,'#fff1b7')
 }else{
  b(-9,-7,18,6,'#694051');b(-6,-12,3,7,'#daac75');b(4,-13,3,8,'#daac75')
  oval(g,x-5,y-13,4,4,'#eca34f');oval(g,x+5,y-14,4,4,'#d3687d')
 }
}
function drawDoor(g,o,x,y){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 if(!o.anchor){
  b(-11,-22,22,24,'#233238');b(-9,-21,18,20,'#775340');b(-7,-19,14,16,'#a57455')
  b(-5,-17,10,6,'#b0dbbb');b(4,-8,2,2,'#ffda82')
 }else{
  b(-10,-10,20,7,'#654c42');b(-9,-9,18,5,'#e8b771')
 }
 const dy=o.anchor?-12:-2
 pixels(g,x-4,y+dy,['   kk   ','  kyyk  ',' kyyyyk ','kyyyyyyk','   yy   ','   yy   '],{k:ink,y:'#ffe39b'},false)
}
function bandLights(g,finished,beat){
 if(!finished)return
 for(let j=0;j<7;j++){
  const x=84+j*24,y=42+(j%2)*6
  oval(g,x,y,beat%7===j?5:2,beat%7===j?4:2,beat%7===j?'#fff4ba':'#f1bd77')
 }
}
