const icons={
 map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3z M9 3v15m6-12v15',
 book:'M12 6C9 3 4 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-2 0-7-1-10 2v14',
 heart:'M12 21L3 12C-2 4 8 0 12 7c4-7 14-3 9 5z',
 bag:'M5 21q-2 0-2-3V9q0-4 5-4h8q5 0 5 4v9q0 3-2 3z M9 5V2h6v3M7 20v-7h10v7M8 9h8',
 dice:'M5 2h14q3 0 3 3v14q0 3-3 3H5q-3 0-3-3V5q0-3 3-3M7 7h.5M17 7h.5M12 12h.5M7 17h.5M17 17h.5',
 gm:'M4 20L17 7l-2-2L2 18zM7 4v4M5 6h4M18 13v6m-3-3h6M20 2v3m-1.5-1.5h3',
 party:'M4 10a4 4 0 1 0 8 0 4 4 0 1 0-8 0M1 21q0-6 7-6t7 6M16 6a4 4 0 1 1 0 8m1 2q5 0 5 5',
 sound:'M3 9h4l6-5v16l-6-5H3zM17 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l6-5v16l-6-5H3zM17 9l5 6m-5 0l5-6',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 flag:'M5 22V3m0 1q3-3 8-1t8 0v10q-3 2-8 0t-8 1'
}
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>'
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const cache={}
function img(i,hero=false,n=48){
 const k=i+'-'+hero
 if(!cache[k])cache[k]=portrait(hero?'hero':'pet',i)
 return '<img alt="" width="'+n+'" height="'+n+'" src="'+cache[k]+'">'
}
// Only expose voices that the browser identifies as local to this device.
function reader(){
 if(!window.speechSynthesis)return null
 return window.speechSynthesis.getVoices().find(v=>v.localService&&/^en[-_]/i.test(v.lang))
}
function readAloud(){
 let voice=reader()
 if(!voice)return toast('Try reading this one together.')
 const text=Array.from($('sheet').querySelectorAll('h2,p')).map(e=>e.textContent).join('. ')
 const utterance=new SpeechSynthesisUtterance(text)
 utterance.voice=voice;utterance.rate=.82
 window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance)
}
const b=(doit,label,cl='choice')=>'<button type="button" class="'+cl+'" data-do="'+doit+'">'+label+'</button>'
const row=(...buttons)=>'<div class="choices">'+buttons.join('')+'</div>'
const para=t=>'<p>'+t+'</p>'
const note=t=>'<p class="note">'+t+'</p>'
const small=t=>'<p class="small">'+t+'</p>'
const dots=(n,on)=>'<div class="dots">'+Array.from({length:n},(_,i)=>'<i class="'+(i<on?'on':'')+'"></i>').join('')+'</div>'
const change=(el,v)=>{if(el._last!==v){el._last=v;el.innerHTML=v}}
const species=i=>world.species[i][0]
const sessionName='poketop:'+new URL('.',location.href).pathname
let key=sessionStorage.getItem(sessionName)||'',newPlayer=true,skin=0,pet=0,links=[],busy=false,connected=true,modal='',beats=0,audio=null,enabled=true,timeout,modalStep,modalRound
function tone(n=580,d=.13){
 if(!enabled)return
 try{
  audio=audio||new (window.AudioContext||window.webkitAudioContext)()
  if(audio.state==='suspended')audio.resume()
  let osc=audio.createOscillator(),amp=audio.createGain()
  osc.type='triangle';osc.frequency.value=n;osc.connect(amp);amp.connect(audio.destination)
  amp.gain.setValueAtTime(.11,audio.currentTime);amp.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d)
  osc.start();osc.stop(audio.currentTime+d)
 }catch{}
}
function toast(t){
 clearTimeout(timeout);$('toast').textContent=t;$('toast').hidden=false
 timeout=setTimeout(()=>$('toast').hidden=true,3600)
}
function mode(make){
 newPlayer=make
 $('mode').hidden=!world.started
 $('first').hidden=world.started
 $('first').textContent='Start your family adventure'
 $('newfields').hidden=!make
 $('tablecode').hidden=!world.started
 $('intro').textContent=!world.started?'You’ll be the guide. Choose a PIN to sign back in.':make?'Join the same Wi-Fi as your guide. Pick a PIN to come back later.':'Use your saved name and PIN to return.'
 $('enter').innerHTML=(make?(world.started?'Join table':'Start adventure'):'Continue adventure')+' '+icon('arrow')
 for(let btn of document.querySelectorAll('[data-mode]'))btn.classList.toggle('selected',btn.dataset.mode===(make?'create':'login'))
 $('error').textContent=''
}
function options(){
 $('heroes').innerHTML=outfits.map((_,i)=>'<button type="button" data-skin="'+i+'" class="'+(i===skin?'selected':'')+'" aria-pressed="'+(i===skin)+'" aria-label="Explorer '+(i+1)+'">'+img(i,true,48)+'</button>').join('')
 $('pets').innerHTML=[0,1,2].map(i=>'<button type="button" data-pet="'+i+'" aria-pressed="'+(i===pet)+'" class="'+(i===pet?'selected':'')+'">'+img(i,false,56)+species(i)+'</button>').join('')
}
$('entry').addEventListener('click',e=>{
 let v=e.target.closest('button')?.dataset
 if(!v)return
 if(v.mode)mode(v.mode==='create')
 if(v.skin||v.pet){
  if(v.skin)skin=+v.skin;else pet=+v.pet
  options();tone(450+pet*80+skin*25)
 }
})
async function request(body){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),5000)
 try{
  const response=await fetch('./api.php',{method:'POST',headers:{'Content-Type':'application/json','X-Player':key},body:JSON.stringify(body),signal:abort.signal})
  const data=await response.json()
  if(!response.ok){let e=new Error(data.error);e.status=response.status;throw e}
  return data
 }finally{clearTimeout(timer)}
}
function exitGame(){
 key='';sessionStorage.removeItem(sessionName);location.reload()
}
function apply(data){
 if(!data.state||state&&state.revision>data.state.revision)return
 let old=state
 state=data.state
 if(data.links)links=data.links
 if(!old){
  $('welcome').hidden=true;$('game').hidden=false
  document.body.classList.add('playing')
  resize()
 }
 if(!old||old.round!==state.round||state.paused!==old.paused){
  stop()
  if(old&&modal!=='gm')closeSheet()
 }
 updateSprites()
 hud()
 if(old&&old.step!==state.step){if(modal==='quest')closeSheet();if(modal==='book')openPanel('book');toast(state.events.at(-1))}
 if(!state.paused&&me().battle&&(!old||old.players[old.me].battle?.token!==me().battle.token||old.paused))battle()
 if(old&&JSON.stringify(old.check)!==JSON.stringify(state.check)){
  if(modal==='group'){if(state.check)openPanel('group');else closeSheet()}
  if(!old.check&&state.check){tone(740);toast('Group roll! Tap the yellow dice button.')}
  if(state.check&&Object.keys(state.check.rolls).length===state.check.ids.length)toast(state.events.at(-1))
 }
 if(old&&old.gmNote!==state.gmNote&&state.gmNote)tone(775)
}
async function poll(){
 if(!key||busy)return
 const used=key
 try{
  let data=await request({cmd:'state'})
  if(used!==key)return
  if(!connected){connected=true;toast('Back online.')}
  apply(data)
 }catch(e){
  if(e.status===401)exitGame()
  else if(connected){connected=false;stop();toast('Reconnecting to the guide…');$('region').textContent='Reconnecting…'}
 }
}
async function act(a,quiet=false){
 if(busy)return null
 busy=true
 try{
  const data=await request(a)
  if(a.cmd==='logout'){exitGame();return {}}
  apply(data)
  const r=data.result||{}
  if(r.hint){if($('hint'))$('hint').textContent=r.hint;else toast(r.hint)}
  if(!quiet&&r.message)toast(r.message)
  return r
 }catch(e){
  if(e.status===401)exitGame()
  else if(!quiet||!e.status)toast(e.status?e.message:'Lost connection. Check the host computer.')
  if(!e.status)console.error(e)
  return null
 }finally{busy=false}
}
$('entry').addEventListener('submit',async e=>{
 e.preventDefault()
 $('enter').disabled=true
 try{
  const data=await request({cmd:'login',name:$('player').value,pin:$('pin').value,skin,s:pet,code:$('code').value,create:newPlayer})
  key=data.key;sessionStorage.setItem(sessionName,key)
  const first=!world.started
  world.started=true
  apply(data);tone(640)
  if(first)openPanel('people')
 }catch(e){
  $('error').textContent=e.status?e.message:'Could not reach the game. Check Apache in XAMPP.'
  if(e.status&&e.message.includes('table code')&&!world.started){world.started=true;mode(true);$('error').textContent=e.message}
  if(!e.status)console.error(e)
 }finally{$('enter').disabled=false}
})
function hud(){
 let p=me(),q=world.quests[state.step]
 let area=p.x>=36?'Reedwater':p.x<13?'Rustle Woods':p.y<10?'Star Hill':'Mossbank'
 $('region').textContent=connected?area:'Reconnecting…'
 change($('sound'),icon(enabled?'sound':'mute'))
 change($('invite'),icon('party')+(state.code||'Table'))
 change($('profile'),img(p.skin,true,33)+'<span>'+esc(p.name)+'</span>')
 $('chapter').textContent='FIELD TRIP 0'+(state.step<3?1:state.step<5?2:3)+'   /   '+(state.step===7?'COMPLETE':'SHARED QUEST')
 $('title').textContent=q[0];$('objective').textContent=q[1]
 change($('track'),(goal()?'Walk to '+byId(goal()).label:'Explore map')+icon('arrow'))
 change($('miniQuest'),icon('flag')+q[1])
 $('count').textContent=state.players.filter(k=>k.online).length+' online'
 change($('party'),state.players.filter(k=>k.online).map(k=>'<button title="'+esc(k.name)+'" aria-label="'+esc(k.name)+'" data-do="people">'+img(k.skin,true,40)+'</button>').join(''))
 change($('log'),state.events.slice().reverse().map(t=>para(esc(t))).join(''))
 const guide=document.querySelector('.guideBtn')
 guide.hidden=state.me!==0
 change(guide,icon('gm')+(state.paused?'Resume at guide desk':'Guide desk'))
 const items=[['map','Map'],['heart','Friends'],['bag','Bag'],['book','Journal'],['dice','Roll']]
 if(state.me===0&&matchMedia('(max-width:940px),(max-height:590px)').matches)items.push(['gm','Guide'])
 change($('tools'),items.map(([n,l])=>b(n,icon(n)+l,'')).join(''))
 $('paused').hidden=!state.paused
 $('group').hidden=!state.check
 if(state.check){
  const r=state.check
  change($('group'),icon('dice')+((r.ids.includes(p.id)&&!r.rolls[p.id])?'Roll together':'Group roll')+' · '+Object.values(r.rolls).reduce((a,b)=>a+b,0)+' / '+r.target)
 }
 $('notice').hidden=!state.gmNote
 $('notice').textContent=state.gmNote
 let close=active().filter(o=>dist(o,p)<=1).sort((a,b)=>Number(b.id===goal())-Number(a.id===goal()))
 focusId=close[0]?.id
 $('action').hidden=!focusId||!!p.battle||state.paused
 $('action').textContent=focusId?(close.length>1?'Choose action':close[0].label+'  ›'):''
}
function dialog(id,title,html){
 stop();modal=id
 if(window.speechSynthesis)window.speechSynthesis.cancel()
 if(['quest','info','wild','shop','message','group'].includes(id)&&reader())html=b('read',icon('sound')+' Read with me','minor')+html
 $('sheet').innerHTML=b('close','×','close')+'<h2 id="heading">'+esc(title)+'</h2>'+html+'<div id="hint" role="status"></div>'
 $('sheet').querySelector('.close').setAttribute('aria-label','Close')
 $('shade').hidden=false;$('shade').scrollTop=0
}
function closeSheet(){
 if(modal==='battle'&&state&&me().battle&&!state.paused){toast('Use “Leave” to end the encounter.');return}
 if(window.speechSynthesis)window.speechSynthesis.cancel()
 modal='';$('shade').hidden=true
}
$('shade').addEventListener('click',e=>{if(e.target===$('shade'))closeSheet()})
function interact(){
 let here=active().filter(o=>dist(o,me())<=1)
 if(here.length===1)visit(here[0])
 else if(here.length)dialog('here','Look around',here.map(o=>b('visit:'+o.id,o.label,'unit')).join(''))
 else toast('Step next to a creature, a sign, or a guide.')
}
function visit(o){
 if(!o||dist(o,me())>1)return
 if(o.id===goal()){beats=0;return quest()}
 if(o.kind==='wild')return dialog('wild','Wild '+o.label,img(o.s,false,100)+para(world.species[o.s][2])+small('Play a rhythm duel to make a friend. Bring their shyness down to zero.')+row(b('start:'+o.id,'Play together','primary'),b('close','Maybe later')))
 if(o.kind==='shop'){
  const n=me().coins
  return dialog('shop','Pip’s Pantry',para('Two berries cost 2 coins. You have '+n+'.')+(n>=2?note('How many coins will you have left?')+row(...[n-1,n-2,n].sort(()=>Math.random()-.5).map(k=>b('buy:'+k,k+' coins'))):small('Make a new friend to earn three coins.')))
 }
 if(o.kind==='well')return dialog('spring','The spring',para('Pick berries beside the cool water. Refill your bag up to two berries.')+row(b('start:well','Pick berries','primary')))
 let words={scout:'Follow the little gold flag in your journal. I’ll meet you back here!',log:'The old log makes a deep drum sound. Tap, tap!',pond:'The reeds sway. A frog hums a tune.',ferry:'Two little boats bob against the dock.',hill:'The star watches over the valley.',sign:'West to Rustle Woods. East to Reed Pond. South to the pantry.'}
 dialog('info',o.label,para(words[o.id])+note(world.quests[state.step][1])+row(b('track',goal()?'Follow quest':'Open map','primary')))
}
function quest(){
 modalStep=state.step;modalRound=state.round
 const k=modalStep,who=byId(goal())
 if(!who)return
 let parts=[
  para('“Our bell is gone! I heard a pup in the woods. Can you find it?”')+note('Tap, tap! Look by the red log.')+row(b('quest:yes','Let’s go!','primary')),
  img(3,false,76)+para('A pup hid the bell to make a drum. How will you get it out?')+small('Roll a die and add 1 for your partner. Get 4 or more for a clean rescue. A low roll makes a muddy mess!')+row(b('quest:Dig','Dig'),b('quest:Sing','Sing'),b('quest:My idea','My idea')),
  para('Wake the bell with 5 beats. The pup played 2. How many more?')+dots(5,2+beats)+small('You tapped '+beats+' times.')+row(b('tap','Tap a beat','gold'),b('undo','Reset'),b('ring','Ring it!','primary')),
  img(4,false,76)+note('A frog sits on a reed. It sings to the moon.')+para('What does the frog sit on?')+row(b('quest:moon','Moon'),b('quest:reed','Reed'),b('quest:rock','Rock')),
  para('Sol has 8 boxes and two boats. Each boat can hold 5 boxes.')+dots(8,8)+note('How many boxes go in the first boat so both boats can float?')+row(...[2,3,4,5,6].map(n=>b('boat:'+n,n))),
  note('As the sun sets, a star lights up the hill.')+para('What lights up the hill?')+row(b('quest:sun','Sun'),b('quest:bell','Bell'),b('quest:star','Star')),
  img(8,false,82)+para('“You found our bell, helped the boats and lit the hill! How did you do it?”')+small('Tell your group about one thing you did together.')+row(b('quest:finish','Collect our medals','gold'))
 ]
 dialog('quest',who.label,parts[k])
}
function battle(){
 const p=me(),a=p.battle
 if(!a)return
 const correct=a.hp-a.damage,choices=[correct,correct+1,correct?correct-1:2]
 for(let n=0;n<a.turn%3;n++)choices.unshift(choices.pop())
 dialog('battle','Rhythm duel', '<div class="split">'+img(p.lead,false,96)+'<strong>vs.</strong>'+img(a.s,false,96)+'</div>'+
 '<div class="split"><span>'+species(p.lead)+'</span><span>'+species(a.s)+'</span></div>'+
 para('Shyness · '+a.hp+' / '+a.max)+dots(a.max,a.hp)+
 small('Your partner plays '+a.damage+' beat'+(a.damage===1?'':'s')+'. How many dots will be left?')+
 '<p class="big">'+a.prompt+' = ?</p>'+row(...choices.map(n=>b('hit:'+n,n,'gold')))+
 row(b('duel:roll','Roll a die'),p.berries?b('duel:berry','Berry × '+p.berries):'')+
 small('Roll 4+ to remove two dots, otherwise one. A berry removes three.')+row(b('duel:leave','Leave','minor'),state.me===0?b('pauseBattle','Pause table','minor'):''))
}
function drawMap(){
 const m=$('overview'),g=m.getContext('2d')
 m.width=bg.width;m.height=bg.height
 g.drawImage(bg,0,0)
 for(let o of active()){
  const x=o.x*24+12,y=o.y*24+12
  oval(g,x,y,16,16,ink);oval(g,x,y,11,11,o.id===goal()?'#ffcc16':o.kind==='wild'?'#ffeae0':'#88f4c6')
 }
 for(let q of state.players.filter(p=>p.online)){
  const x=q.x*24+12,y=q.y*24+12
  oval(g,x,y,23,23,ink);oval(g,x,y,17,17,q.id===state.me?'#eb5446':'#54b2ff')
 }
}
function openPanel(id){
 const p=me(),q=world.quests[state.step]
 if(id==='message')dialog(id,'From the guide',para(esc(state.gmNote))+row(b('close','Got it','primary')))
 if(id==='group'&&state.check){
  const c=state.check,total=Object.values(c.rolls).reduce((a,b)=>a+b,0),done=Object.keys(c.rolls).length===c.ids.length
  const outcome=total>=c.target?'A clean success!':'Success with a twist. What happens next?'
  dialog('group','Roll together',note(esc(c.text))+para('Goal: '+c.target+' · Total so far: '+total)+
   c.ids.map(i=>'<div class="unit">'+img(state.players[i].skin,true,36)+'<div>'+esc(state.players[i].name)+'</div>'+ (c.rolls[i]||'Waiting…')+'</div>').join('')+
   (done?note(Object.values(c.rolls).join(' + ')+' = '+total+'<br>'+outcome):small('Each explorer gets one die. Add up the rolls together.'))+
   row(c.ids.includes(p.id)&&!c.rolls[p.id]?b('groupRoll','Roll my die','gold'):'',p.id===0?b('endCheck',done?'Finish':'End early'):''))
 }
 if(id==='groupSetup'){
  const n=state.players.filter(k=>k.online).length
  dialog('groupSetup','Group challenge',para('Give each online player one die. Can your team reach the goal?')+
   '<label>Challenge<textarea id="challenge" rows="2" maxlength="90">Can we lift the fallen tree together?</textarea></label><label>Goal for '+n+' dice<input type="number" id="goalNumber" min="1" max="'+(6*n)+'" value="'+(3*n)+'"></label>'+
   small('If the roll falls short, invent a funny twist and keep going.')+row(b('startCheck','Invite the party','primary')))
 }
 if(id==='map'){
  dialog(id,'Mossbank Valley','<canvas id="overview"></canvas>'+small('Red is you. Blue is your party. Gold marks the quest. Pick a stop to walk there.')+
  '<div class="trail">'+active().map(o=>b('go:'+o.id,(o.kind==='wild'?img(o.s,false,28):'')+o.label,o.id===goal()?'gold':'choice')).join('')+'</div>')
  drawMap()
 }
 if(id==='profile'){
  dialog(id,p.name,'<div class="pill">'+img(p.skin,true,62)+img(p.lead,false,62)+(state.me===0?'Guide':'Explorer')+'</div>'+para('Move with the arrow keys, WASD, the touch pad, or tap a spot on the map.')+para('Tap a creature to walk to it. Use E or the gold button nearby to interact. Press M for the map.')+small('Sign in later using this name and your four-digit PIN. Every step is saved.')+row(b('people','Players'),b('logout','Sign out')))
 }
 if(id==='people'){
  const host=state.me===0
  let address=links.map(v=>'<div class="pill">'+esc(v)+'</div>').join('')
  dialog(id,host?'Invite players':'Our table',(host?para('Open this address on another device on the same Wi-Fi.')+(address||small('Use this computer’s Wi-Fi IP in place of localhost in '+esc(new URL('.',location.href).href)+'.'))+note('Choose New player. Table code <strong>'+state.code+'</strong>')+small('Each tab can play a different explorer. Use a new tab for another local player.'):'')+
   state.players.map(q=>'<div class="unit">'+img(q.skin,true,46)+'<div>'+esc(q.name)+(q.id===0?' · Guide':'')+'<small>'+(q.online?'Online':'Away')+' · '+species(q.lead)+'</small></div>'+(q.online&&q.id!==state.me?b('follow:'+q.id,'Find','minor'):'')+'</div>').join('')+row(b('close','Back to the valley','primary')))
 }
 if(id==='heart'||id==='bag'){
  const team=id==='heart'
  dialog(id,team?'Friends · '+p.team.length+' / '+world.species.length:'My bag',team?small('Pick a friend to walk with you. Discover new ones along the trail.')+p.team.map(s=>b('lead:'+s,img(s,false,58)+'<div>'+species(s)+(p.lead===s?' · Following':'')+'<small>'+world.species[s][2]+'</small></div>','unit')).join(''):
   note(p.coins+' coins · '+p.berries+' berries · '+p.medals+' medals')+para('Give berries to wild creatures in a rhythm duel. The spring refills up to two for free.')+row(b('go:shop','Visit pantry'),b('go:well','Visit spring')))
 }
 if(id==='book'||id==='story'){
  dialog('book',q[0],note(q[1])+row(b('track',goal()?'Walk to '+byId(goal()).label:'Explore map','primary'))+
  '<h3>Our trail</h3>'+state.events.slice(-10).reverse().map(t=>small(esc(t))).join(''))
 }
 if(id==='gm'&&state.me===0){
  dialog(id,'Guide desk',note(q[1])+small('Guide tip · '+['Ask a player to read the clue aloud.','Let your child make up a rescue plan.','Tap twice. Let them complete the five beats.','Try sounding out the word “reed”.','Count out eight toys. Several answers work.','Ask what happens when the sun sets.','Ask each explorer for a favorite moment.','Make up your own encounter or replay the trail.'][state.step])+
  row(b('pause',state.paused?'Resume':'Pause','gold'),b('gather','Gather at camp'))+
  row(state.check?b('group','View group roll','primary'):b('groupSetup','Start a group roll','primary'))+
  '<h3>Tell a story</h3><textarea id="narrate" rows="2" maxlength="160" placeholder="A twig snaps in the woods…">'+esc(state.gmNote)+'</textarea>'+
  row(b('guide','Show everyone','primary'),b('clear','Clear'))+
  '<h3>Wild encounters</h3>'+small('Place a creature close to you. Each explorer can make friends with it once.')+
  '<div class="trail">'+world.species.map((v,i)=>b('spawn:'+i,img(i,false,30)+v[0])).join('')+'</div>'+
  '<h3>Duel difficulty</h3>'+row(...[5,10].map(n=>b('level:'+n,n+' dots',n===state.level?'gold':'choice')))+
  row(b('grant','Give berries'),b('restart','Replay story')))
 }
}
async function action(raw){
 const [doit,v]=raw.split(':')
 if(busy&&doit!=='close'&&doit!=='sound'&&!walking)return
 if(doit==='read')return readAloud()
 if(doit==='close')return closeSheet()
 if(doit==='sound'){enabled=!enabled;tone();return hud()}
 if(doit==='zoomin'||doit==='zoomout'){zoom=Math.max(-2,Math.min(3,zoom+(doit==='zoomin'?1:-1)));return resize()}
 if(doit==='interact')return interact()
 if(doit==='visit')return visit(byId(v))
 if(doit==='startCheck'){
  if(await act({cmd:'startCheck',text:$('challenge').value,target:Number($('goalNumber').value)}))openPanel('group')
  return
 }
 if(doit==='groupRoll'||doit==='endCheck'){
  let result=await act({cmd:doit,key:state.check?.key})
  if(result?.die)tone(330+result.die*90)
  return
 }
 if(doit==='dice'){
  let r=await act({cmd:'die'})
  if(r){tone(400+r.die*90);toast('You rolled a '+r.die+'!')}
  return
 }
 if(doit==='go'||doit==='track'||doit==='follow'){
  closeSheet()
  if(doit==='track'&&!goal())return openPanel('map')
  if(doit==='follow')return go(state.players[+v],false)
  return go(byId(doit==='go'?v:goal()))
 }
 if(doit==='logout')return act({cmd:'logout'})
 if(doit==='lead'){
  if(await act({cmd:'partner',s:+v})){closeSheet();toast(species(+v)+' is following you!')}
  return
 }
 if(doit==='tap'||doit==='undo'){
  if(doit==='undo')beats=0
  else if(beats<5){beats++;tone(360+beats*90)}
  return quest()
 }
 if(['ring','quest','boat'].includes(doit)){
  let r=await act({cmd:'quest',step:modalStep,round:modalRound,id:world.quests[modalStep][2],answer:doit==='ring'?beats:doit==='boat'?+v:v})
  if(r&&!r.hint){closeSheet();tone(880)}
  return
 }
 if(doit==='buy'||doit==='start'){
  let r=await act({cmd:'visit',id:doit==='buy'?'shop':v,answer:doit==='buy'?+v:null})
  if(r&&!r.hint&&!me().battle)closeSheet()
  return
 }
 if(doit==='hit'||doit==='duel'){
  if(!me().battle)return
  let r=await act({cmd:'duel',choice:doit==='hit'?'tap':v,answer:+v,token:me().battle.token})
  if(!r||r.hint)return
  if(!me().battle){
   closeSheet()
   if(r.friend!==undefined){tone(980);dialog('reward','A new friendship!',img(r.friend,false,106)+para(species(r.friend)+' is your friend. You earned 3 coins!')+row(b('lead:'+r.friend,'Walk together','primary'),b('close','Keep exploring')))}
  }else{tone(600);if(r.die)toast('You rolled a '+r.die+'!')}
  return
 }
 if(doit==='restart'||doit==='gather')return dialog('confirm',doit==='restart'?'Replay the story?':'Gather at camp?',para(doit==='restart'?'Everyone returns to camp. Reset quests and encounters, keeping friends, medals and supplies.':'All explorers return to camp. Open duels will end.')+row(b('confirm:'+doit,'Confirm','gold'),b('gm','Cancel')))
 if(['confirm','pause','pauseBattle','guide','clear','level','grant','spawn'].includes(doit)){
  const cmd=doit==='confirm'?v:doit==='clear'?'guide':doit==='pauseBattle'?'pause':doit
  let r=await act({cmd,s:+v,value:+v,text:doit==='guide'?$('narrate').value:''})
  if(!r)return
  if(doit==='level')return openPanel('gm')
  if(modal!=='battle'||state.paused)closeSheet()
  if(['grant','spawn','guide'].includes(cmd))toast('Table updated.')
  return
 }
 openPanel(doit)
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-do]')
 if(btn&&state)action(btn.dataset.do)
})
async function init(){
 try{
  const firstResponse=await fetch('./api.php?world=1',{cache:'no-store'})
  world=await firstResponse.json()
  if(!firstResponse.ok||!world.grid)throw new Error(world.error||'Missing map data.')
  reader();bg=scenery(world);resize();options();mode(!world.started);$('enter').disabled=false
  requestAnimationFrame(frame)
  if(key)await poll()
  let polling=false
  setInterval(async()=>{if(polling)return;polling=true;try{await poll()}finally{polling=false}},180)
 }catch(e){$('error').textContent='Could not load the valley. Open the game through XAMPP and try check.php. '+e.message;console.error(e)}
}
init()
