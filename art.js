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
  for(let [hx,hy,r] of w.houses)if(hy===j&&hx===i)cottage(x+12,y+22,r)
 }
 return c
}
function drawObject(g,o,x,y,t){
 const b=(i,j,w,h,c)=>box(g,x+i,y+j,w,h,c)
 shadow(g,x,y)
 switch(o.id){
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
 case 'shop':case 'sign':
  b(-2,-16,4,16,'#804432');b(-11,-19,22,13,'#593537');b(-10,-18,20,10,'#ffc477')
  if(o.id==='shop'){oval(g,x,y-12,4,3,'#ed454c');b(0,-18,4,3,'#427d39')}
  else{b(-6,-14,11,2,ink);b(3,-16,2,6,ink);b(5,-15,2,4,ink)}break
 default:critter(g,x,y,o.s,Math.round(1+Math.sin(t/270+x*.03)))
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
