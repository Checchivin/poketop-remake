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
 return window.speechSynthesis.getVoices().find(v=>v.localService&&/^en(?:[-_]|$)/i.test(v.lang))
}
function readAloud(){
 if(modal==='reference')return
 speakLocal(Array.from($('sheet').querySelectorAll('h2,p')).map(e=>e.textContent).join('. '))
}
function speakLocal(text){
 const voice=reader()
 if(!voice)return toast('Try reading this one together.')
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
function change(el,value){
 if(el._last===value)return
 const focused=el.contains(document.activeElement)?document.activeElement.dataset.do:null
 el._last=value
 el.innerHTML=value
 if(focused)Array.from(el.querySelectorAll('[data-do]')).find(node=>node.dataset.do===focused)?.focus({preventScroll:true})
}
const species=i=>world.species[i][0]
const sessionName='poketop:'+new URL('.',location.href).pathname
let key=sessionStorage.getItem(sessionName)||'',newPlayer=true,skin=0,pet=0,links=[],busy=false,connected=true
let modal='',beats=0,audio=null,enabled=localStorage.getItem(sessionName+':sound')!=='off',timeout
let modalStep,modalLocal,sideStage,workshopBeats=0,bandBeat=-1,bandTimers=[],arrivalTimer
const actor=()=>({round:state.round,map:me().map,loc:me().loc,from:[me().x,me().y]})
function unlockAudio(){
 if(!enabled||navigator.userActivation?.isActive===false)return
 try{
  audio=audio||new (window.AudioContext||window.webkitAudioContext)()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }catch{}
}
document.addEventListener('click',unlockAudio,{capture:true})
document.addEventListener('pointerup',unlockAudio,{capture:true})
document.addEventListener('keydown',unlockAudio,{capture:true})
function tone(n=580,d=.13){
 if(!enabled)return
 try{
  if(!audio||audio.state!=='running')return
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
 dismissReferenceShelf()
 key='';sessionStorage.removeItem(sessionName);location.reload()
}
function apply(data){
 if(!data.state||state&&state.revision>data.state.revision)return
 const old=state
 state=data.state
 if(data.links)links=data.links
 const previous=old?.players[old.me],changed=!old||previous.map!==me().map
 const newOuting=old&&old.round!==state.round
 const passage=changed&&doorFlight?.to===me().map&&doorFlight.round===state.round
 if(!old){
  $('welcome').hidden=true;$('game').hidden=false
  document.body.classList.add('playing')
 }
 if(changed||newOuting){
  if(passage&&!newOuting)clearMovement();else stop()
  selectMap(me().map)
  if(old){
   clearTimeout(arrivalTimer)
   $('arrival').textContent=mapName(map.id)
   $('arrival').hidden=false
   arrivalTimer=setTimeout(()=>$('arrival').hidden=true,1450)
  }
 }else if(old.paused!==state.paused)stop()
 if(old&&(changed||newOuting||old.paused!==state.paused)&&modal!=='gm')closeSheet()
 updateSprites()
 hud()
 if(!old)return me().battle&&!state.paused&&battle()
 const rosterChanged=state.players.some((p,i)=>{
  const q=old.players[i]
  return !q||p.map!==q.map||p.online!==q.online||p.lead!==q.lead
 })
 if(old.gmNote!==state.gmNote||Boolean(old.check)!==Boolean(state.check))resize()
 const discoveriesChanged=Object.keys(state.discoveries).some(k=>old.discoveries[k]!==state.discoveries[k])
 const lanternProgress=old.lantern.stage!==state.lantern.stage||discoveriesChanged
 if(modal==='heart'||modal==='reference'){
  const p=me()
  const friendsChanged=discoveriesChanged||previous.lead!==p.lead||
   JSON.stringify(previous.team)!==JSON.stringify(p.team)||
   JSON.stringify(previous.firstMeetings)!==JSON.stringify(p.firstMeetings)
  if(friendsChanged){
   if(modal==='heart')refreshFieldGuide()
   else renderReferenceShelf()
  }
 }
 if(modal==='map')renderAtlas()
 if(discoveriesChanged||old.briarwood.stage!==state.briarwood.stage)announceBriarwood(old)
 if(modal==='people'&&(rosterChanged||discoveriesChanged))refreshPeople()
 if(lanternProgress){
  canvas.setAttribute('aria-label',mapName(map.id)+'. Tap a floor or path to walk, or use the arrow keys.')
  if(modal==='book'||modal==='board')change($('lanternJournal'),lanternJournal())
  lanternChanged(old)
 }
 if(old.step!==state.step){
  if(modal==='quest')closeSheet()
  if(modal==='book'||modal==='board')openPanel(modal)
  toast(state.events.at(-1))
 }
 if(old.music.stage!==state.music.stage){
  if(modal==='book'||modal==='board')openPanel(modal)
  if($('guideMusicHint'))$('guideMusicHint').textContent=musicHint()
  if(modal==='side'&&!busy){
   const o=byId(sideObject)
   if(o&&dist(me(),o)<=1)openSide(o)
  }
  if(state.music.performances>old.music.performances)playBand()
 }
 if(!state.paused&&me().battle&&(previous.battle?.token!==me().battle.token||old.paused))battle()
 if(JSON.stringify(old.check)!==JSON.stringify(state.check)){
  if(modal==='group'){if(state.check)openPanel('group');else closeSheet()}
  if(!old.check&&state.check){tone(740);toast('Group roll! Tap the yellow dice button.')}
  if(state.check&&Object.keys(state.check.rolls).length===state.check.ids.length)toast(state.events.at(-1))
 }
 if(old.gmNote!==state.gmNote&&state.gmNote)tone(775)
}
async function poll(){
 if(!key||busy)return
 const used=key
 try{
  const data=await request({cmd:'state'})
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
  const data=await request({...actor(),...a})
  if(a.cmd==='logout'){exitGame();return {}}
  apply(data)
  const r=data.result||{}
  if(r.hint){if($('hint'))$('hint').textContent=r.hint;else toast(r.hint)}
  if(!quiet&&r.message)toast(r.message)
  return r
 }catch(e){
  if(e.status===401)exitGame()
  else if(!quiet||!e.status)toast(e.status?e.message:'Lost connection. Check the host computer.')
  if(!e.status){connected=false;stop();hud()}
  return null
 }finally{busy=false}
}
$('entry').addEventListener('submit',async e=>{
 e.preventDefault()
 if($('enter').disabled)return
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
 const p=me(),q=world.quests[state.step],track=tracking()
 const objective=track==='music'?musicHint():track==='lantern'?lanternHint():track==='briarwood'?briarHint():q[1]
 $('region').textContent=connected?mapName(map.id):'Reconnecting…'
 change($('sound'),icon(enabled?'sound':'mute'))
 $('sound').setAttribute('aria-pressed',String(enabled))
 change($('invite'),icon('party')+(state.code||'Table'))
 change($('profile'),img(p.skin,true,33)+'<span>'+esc(p.name)+'</span>')
 $('chapter').textContent=track==='main'?'MOSSBANK STORY':'SHARED QUEST'
 $('title').textContent=track==='music'?'The Missing Beat':track==='lantern'?lanternTitle:track==='briarwood'?briarTitle:q[0];$('objective').textContent=objective
 change($('track'),trackLabel()+icon('arrow'))
 change($('miniQuest'),icon('flag')+objective)
 $('count').textContent=state.players.filter(k=>k.online).length+' online'
 change($('party'),state.players.map(k=>'<button class="partyPin" data-do="people">'+img(k.skin,true,30)+'<span>'+esc(k.name)+
  '<small>'+esc(mapName(k.map))+' · '+(k.online?'Online':'Away')+'</small></span></button>').join(''))
 change($('log'),state.events.slice().reverse().map(t=>para(esc(t))).join(''))
 const guide=document.querySelector('.guideBtn')
 guide.hidden=state.me!==0
 change(guide,icon('gm')+(state.paused?'Resume at guide desk':'Guide desk'))
 const items=[['map','Map'],['heart','Friends'],['bag','Bag'],['book','Journal'],['dice','Roll']]
 if(state.me===0&&matchMedia('(max-width:940px),(max-height:590px)').matches)items.push(['gm','Guide'])
 change($('tools'),items.map(([n,l])=>b(n,icon(n)+l,'')).join(''))
 document.body.classList.toggle('indoors',map.type==='interior')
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
 $('action').textContent=focusId?(close.length>1?'Choose action':mapLabel(close[0])+'  ›'):''
}
function dialog(id,title,html,keepRoute=false){
 if(modal==='reference'&&id!=='reference')dismissReferenceShelf()
 $('sheet').classList.toggle('referenceSheet',id==='reference')
 if(!keepRoute)stop()
 modal=id;modalLocal=actor()
 if(window.speechSynthesis)window.speechSynthesis.cancel()
 if(['quest','info','wild','shop','message','group','book','side','practice','board','sol','lantern','briarwood','boarding','boatHelp','battle'].includes(id)&&reader())html=b('read',icon('sound')+' Read with me','minor')+html
 $('sheet').innerHTML=b('close','×','close')+'<h2 id="heading">'+esc(title)+'</h2>'+html+'<div id="hint" role="status"></div>'
 $('sheet').querySelector('.close').setAttribute('aria-label','Close')
 $('shade').hidden=false;$('shade').scrollTop=0
}
function closeSheet(){
 if(modal==='battle'&&state&&me().battle&&!state.paused){toast('Use “Leave” to end the encounter.');return}
 if(window.speechSynthesis)window.speechSynthesis.cancel()
 if(modal==='boarding')pendingBoard=null
 const wasShelf=modal==='reference'
 if(wasShelf)dismissReferenceShelf()
 modal='';$('shade').hidden=true
 if(wasShelf){
  $('sheet').classList.remove('referenceSheet')
  Array.from(document.querySelectorAll('#tools [data-do="gm"], aside [data-do="gm"]'))
   .find(button=>button.getClientRects().length)?.focus({preventScroll:true})
 }
}
$('shade').addEventListener('click',e=>{if(e.target===$('shade'))closeSheet()})
function interact(){
 let here=active().filter(o=>dist(o,me())<=1)
 if(here.length===1)visit(here[0])
 else if(here.length)dialog('here','Look around',here.map(o=>b('visit:'+o.id,esc(mapLabel(o)),'unit')).join(''))
 else toast('Step next to a creature, a sign, or a guide.')
}
function visit(o){
 if(!o||dist(o,me())>1)return
 if(o.kind==='door')return requestPassage(o)
 if(o.id==='ferry')return solDialog()
 if(o.kind.startsWith('briar_')||o.id==='briar_letter')return openBriar(o)
 if(['nella','marsh_sign','lamps','iona','nest'].includes(o.kind))return openLantern(o)
 if(o.id===goal()){beats=0;return quest()}
 if(['leader','books','instrument','rhythm'].includes(o.kind))return openSide(o)
 if(o.kind==='board')return openPanel('board')
 if(o.kind==='ferrylog'||o.kind==='cargo')return boatPractice(o)
 if(o.kind==='wild')return dialog('wild','Wild '+o.label,img(o.s,false,100)+para(world.species[o.s][2])+small(world.catalog[o.s].encounter==='friendly'?'Watch what Thimble will do. Help or talk to light two trust petals.':'Play a rhythm duel to make a friend. Bring their shyness down to zero.')+row(b('start:'+o.id,'Play together','primary'),b('close','Maybe later')))
 if(o.kind==='shop'){
  const n=me().coins
  return dialog('shop','Pip’s Pantry',para('Two berries cost 2 coins. You have '+n+'.')+(n>=2?note('How many coins will you have left?')+row(...[n-1,n-2,n].sort(()=>Math.random()-.5).map(k=>b('buy:'+k,k+' coins'))):small('Make a new friend to earn three coins.')))
 }
 if(o.kind==='well')return dialog('spring','The spring',para('Pick berries beside the cool water. Refill your bag up to two berries.')+row(b('start:well','Pick berries','primary')))
 let words={scout:'Follow the little gold flag in your journal. I’ll meet you back here!',log:'The old log makes a deep drum sound. Tap, tap!',pond:'The reeds sway. A frog hums a tune.',hill:'The star watches over the valley.',sign:'West to Rustle Woods. East to Reed Pond. South to the pantry.',pantry_sign:'Two berries for two coins. Walk through the cottage door to meet Pip.'}
 dialog('info',o.label,para(words[o.id])+note(world.quests[state.step][1])+row(b('track',trackedPoint()?'Follow quest':'Open map','primary')))
}
function quest(){
 modalStep=state.step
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
function battle(talk=false){
 const p=me(),a=p.battle
 if(!a)return
 if(a.mode==='friendly')return friendlyBattle(p,a,talk)
 const correct=a.hp-a.damage,choices=[correct,correct+1,correct?correct-1:2]
 for(let n=0;n<a.turn%3;n++)choices.unshift(choices.pop())
 dialog('battle','Rhythm duel', '<div class="split">'+img(p.lead,false,96)+'<strong>vs.</strong>'+img(a.s,false,96)+'</div>'+
 '<div class="split"><span>'+species(p.lead)+'</span><span>'+species(a.s)+'</span></div>'+
 para('Shyness · '+a.hp+' / '+a.max)+dots(a.max,a.hp)+
 small('Your partner plays '+a.damage+' beat'+(a.damage===1?'':'s')+'. How many dots will be left?')+
 '<p class="big">'+a.prompt+' = ?</p>'+row(...choices.map(n=>turnButton(a,'hit:'+n,n,'gold')))+
 row(turnButton(a,'duel:roll','Roll a die'),p.berries?turnButton(a,'duel:berry','Berry × '+p.berries):'')+
 small('Roll 4+ to remove two dots, otherwise one. A berry removes three.')+row(turnButton(a,'duel:leave','Leave','minor'),state.me===0?b('pauseBattle','Pause table','minor'):''))
}
function turnButton(turn,action,text,style='choice'){
 return '<button type="button" class="'+style+'" data-do="'+action+'" data-id="'+esc(turn.id)+'" data-turn="'+
  esc(turn.token)+'" data-mode="'+(turn.mode||'rhythm')+'" data-round="'+state.round+'">'+text+'</button>'
}
function friendlyBattle(p,a,talk){
 const falling=a.intent==='seeds'
 dialog('battle','Help Thimble', '<div class="friendlyPortrait '+a.intent+'" aria-hidden="true">'+img(a.s,false,104)+
  '<span>'+(falling?'✧':'♪')+'</span></div>'+
  '<p class="note friendlyIntent">'+(falling?'✧ Seeds are about to fall!':'♪ Thimble is listening.')+'</p>'+
  '<div class="forestPetals" aria-label="'+a.trust+' of 2 trust petals">'+petalPicture('leaf',a.trust>=1)+petalPicture('sun',a.trust>=2)+'</div>'+
  small(a.trust+' of 2 trust petals')+
  (talk?para('What will you say?')+row(
   turnButton(a,falling?'friendly:help':'friendly:sing',falling?'I can help! · Catch seeds':'I can sing softly · Fill a petal'),
   turnButton(a,falling?'friendly:wait':'friendly:shout',falling?'I will wait · Watch the seeds':'I can shout · Try a loud call'),
   b('friendBack','Back','minor')):
   row(turnButton(a,'duel:guard',falling?'Guard · Catch seeds with a leaf':'Guard · Hold up a leaf'),
    turnButton(a,'duel:hum',falling?'Skill · Hum the grove tune':'Skill · Hum to light a petal'),
    b('friendTalk','Talk · Choose a reply')))+
  row(turnButton(a,'duel:leave','Leave · Stay here','minor'),p.id===0?b('pauseBattle','Pause table','minor'):''))
}
let sideObject,demonstrating=false,workDemo=0
const musicHint=()=>[
 'Meet band leader Jun in the Music Room.',
 'Find the book marked Red Leaf in the Seed Library.',
 'Visit the Drum Workshop. Help Tern finish five beats.',
 'Go to the Music Room and tap the drum.',
 'Ring the bell in the Music Room.',
 'The song is ready. Visit Jun to hear it again.'
][state.music.stage]
const musicStop=()=>['leader','books','rhythm','drum','bell','leader'][state.music.stage]
function playBand(){
 for(const timer of bandTimers)clearTimeout(timer)
 bandTimers=[]
 const song=[392,494,587,494,440,392,659,587,494,392]
 const gap=215
 $('song').hidden=false
 $('songPulse').textContent='○ ○ ○ ○ ○'
 for(let i=0;i<song.length;i++){
  bandTimers.push(setTimeout(()=>{
   bandBeat=i
   $('songPulse').textContent=Array.from({length:5},(_,n)=>n===i%5?'●':'○').join(' ')
   tone(song[i],i===9?.45:.18)
  },gap*i))
 }
 bandTimers.push(setTimeout(()=>{bandBeat=-1;$('song').hidden=true},gap*song.length+400))
}
function openSide(o){
 sideObject=o.id;sideStage=state.music.stage
 workDemo++
 demonstrating=false
 const stage=sideStage
 if(o.kind==='leader'){
  return dialog('side',o.label,stage===0?
   para('“Our song is missing a beat. Can you help?”')+note('“Find a book with a red leaf in the Seed Library.”')+
   row(b('side:begin','We’ll help!','primary')):
   para(musicHint())+row(stage===5?b('band','Play our song','gold'):b('go:'+musicStop(),'Follow the clue')))
 }
 if(o.kind==='books'){
  const books=note('🍃 Red Leaf · 🍂 Oak Leaf · ✦ Star Seed')
  return dialog('side',o.label,books+(stage===1?
   para('Jun asked for a book with a red leaf. Which one will you open?')+
   row(b('side:oak-leaf','🍂 Oak Leaf'),b('side:red-leaf','🍃 Red Leaf','gold'),b('side:star-seed','✦ Star Seed')):
   stage>=2?para('🍃 Red Leaf')+note('Tap the drum. Then ring the bell.'):para(musicHint())))
 }
 if(o.kind==='instrument'){
  return dialog('side',o.label,para(stage===5?'The band is ready for free play.':musicHint())+
   row(b('instrument:'+o.id,{drum:'Tap the drum',bell:'Ring the bell',shaker:'Shake the shaker'}[o.id],'gold')))
 }
 workshopBeats=0
 dialog('side',o.label,para('“Let’s make five beats. I’ll play two. Can you fill the rest?”')+
  '<div id="workDots">'+dots(5,2)+'</div><p id="beatCount" class="small" aria-live="polite">2 from Tern + 0 from you</p>'+
  row(b('workDemo','Play Tern’s two'),b('workReset','Reset'),b('workTap','Tap a beat','gold'),b('workFinish','Try my rhythm','primary'))+
  (stage===2?'':small('Practice any time. '+musicHint())))
}
async function submitSide(answer){
 const stamped=state.music.stamp
 const result=await act({cmd:'music',id:sideObject,stage:sideStage,answer,...modalLocal})
 if(!result||result.hint)return
 if(sideStage===0||sideStage===1){
  const o=byId(sideObject)
  if(o)openSide(o)
 }else if(sideStage===2){
  $('hint').textContent='Five beats! '+me().name+' solved the rhythm for the party.'
  sideStage=state.music.stage
  modalLocal=actor()
 }else if(sideStage===4){
  dialog('side','The band is playing!',para(stamped?'The band played your song again. Your stamp is still in the journal.':'The party earned its music stamp.')+
   small('Replay the story to help the band again. Your stamp stays in the journal.')+row(b('band','Play it again'),b('close','Keep exploring','primary')))
 }else closeSheet()
}
function workshopAction(action){
 const counter=$('beatCount')
 if(!counter)return
 if(action==='workDemo'){
  const demo=++workDemo
  demonstrating=true
  workshopBeats=0
  $('workDots').innerHTML=dots(5,0)
  counter.textContent='Tern is playing…'
  for(let i=1;i<=2;i++)setTimeout(()=>{
   if(!$('beatCount')||demo!==workDemo)return
   tone(220,.14)
   $('workDots').innerHTML=dots(5,i)
   if(i===2){demonstrating=false;counter.textContent='2 from Tern + 0 from you'}
  },i*245)
  return
 }
 if(action==='workReset'){
  workDemo++
  demonstrating=false
  workshopBeats=0
  $('hint').textContent=''
 }else if(demonstrating)return
 if(action==='workTap'&&workshopBeats<5){workshopBeats++;tone(270+workshopBeats*65)}
 if(action==='workFinish'){
  if(sideStage===2)return submitSide(workshopBeats)
  $('hint').textContent=workshopBeats===3?'That makes five! Reset to try it again.':'Tern played two. Try adding three more.'
 }
 $('workDots').innerHTML=dots(5,2+workshopBeats)
 counter.textContent='2 from Tern + '+workshopBeats+' from you = '+(2+workshopBeats)
}
function boatPractice(o){
 dialog('practice',o.label,para('“Today we carried eight seed boxes across the water. Each boat has room for five.”')+
  note('Put some boxes in the first boat. How many can go in it so both boats can carry the load?')+
  dots(8,8)+row(...[2,3,4,5,6].map(n=>b('practiceSplit:'+n,n+' boxes')))+
  row(b('boatHelp','Read the lantern note','minor')))
}
function checkSplit(first){
 const second=8-first
 $('hint').textContent=first<=5&&second<=5?
  first+' in the first boat and '+second+' in the second. All eight boxes fit! Try another way.':
  first+' in one boat and '+second+' in the other. A boat with more than five needs help. Try again.'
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
 if(id==='map')showAtlas()
 if(id==='profile'){
  dialog(id,p.name,'<div class="pill">'+img(p.skin,true,62)+img(p.lead,false,62)+(state.me===0?'Guide':'Explorer')+'</div>'+para('Move with the arrow keys, WASD, the touch pad, or tap a spot on the map.')+para('Tap a creature to walk to it. Use E or the gold button nearby to interact. Press M for the map.')+small('Sign in later using this name and your four-digit PIN. Every step is saved.')+row(b('people','Players'),b('logout','Sign out')))
 }
 if(id==='people'){
  const host=state.me===0
  let address=links.map(v=>'<div class="pill">'+esc(v)+'</div>').join('')
  dialog(id,host?'Invite players':'Our table',(host?para('Open this address on another device on the same Wi-Fi.')+(address||small('Use this computer’s Wi-Fi IP in place of localhost in '+esc(new URL('.',location.href).href)+'.'))+note('Choose New player. Table code <strong>'+state.code+'</strong>')+small('Each tab can play a different explorer. Use a new tab for another local player.'):'')+
   '<div id="peopleList"></div>'+row(b('close','Back to the valley','primary')))
  refreshPeople()
 }
 if(id==='heart'){
  dialog(id,'Friends',fieldGuide())
  refreshFieldGuide()
 }
 if(id==='bag'){
  dialog(id,'My bag',note(p.coins+' coins · '+p.berries+' berries · '+p.medals+' medals'+
   (state.music.stamp?' · Music stamp':'')+(state.lantern.stamp?' · Lanternfen stamp':'')+(state.briarwood.stamp?' · Briarwood stamp':''))+
   para('Give berries to wild creatures in a rhythm duel. The spring refills up to two for free.')+
   row(b('go:shop','Visit pantry'),b('go:well','Visit spring')))
 }
 if(['book','story','board'].includes(id)){
  const m=state.music
  const clue=m.finder?para('“Tap the drum. Then ring the bell.”')+small(esc(m.finder)+' found the red leaf book.'):''
  const drummer=m.drummer?small(esc(m.drummer)+' finished the five-beat rhythm.'):''
  dialog(id==='board'?'board':'book',id==='board'?'Trail board':'Journal',small('You are in '+esc(mapName(map.id))+'.')+
   '<h3>Track a quest</h3>'+row(...Object.entries(trackOptions).map(([key,title])=>b('setTrack:'+key,title,tracking()===key?'gold':'choice')))+
   '<h3>'+esc(q[0])+'</h3>'+note(q[1])+(goal()?row(b('go:'+goal(),trackLabel(anywhere(goal())),'primary')):'')+
   (map.id===world.outdoors?'':row(b('toMap:'+world.outdoors,'Return to Mossbank')))+
   '<h3>The Missing Beat</h3>'+para(musicHint())+clue+drummer+
   (m.stamp?note('Music stamp earned. Story replay lets the band ask for help again. You keep your stamp.'): '')+
   row(b('go:'+musicStop(),'Walk to '+esc(mapName(anywhere(musicStop()).map))))+
   '<div id="lanternJournal">'+lanternJournal()+'</div><div id="briarJournal">'+briarJournal()+'</div>'+
   '<h3>Our trail</h3>'+state.events.slice(-10).reverse().map(t=>small(esc(t))).join(''))
 }
 if(id==='gm'&&state.me===0){
  dialog(id,'Guide desk',note(q[1])+small('Guide tip · '+['Ask a player to read the clue aloud.','Let your child make up a rescue plan.','Tap twice. Let them complete the five beats.','Try sounding out the word “reed”.','Count out eight toys. Several answers work.','Ask what happens when the sun sets.','Ask each explorer for a favorite moment.','Make up your own encounter or replay the trail.'][state.step])+
  row(b('pause',state.paused?'Resume':'Pause','gold'),b('gather','Gather at camp'),b('referenceShelf','Reference shelf','minor'))+
  row(state.check?b('group','View group roll','primary'):b('groupSetup','Start a group roll','primary'))+
  '<h3>The Missing Beat</h3><p class="small" id="guideMusicHint">'+musicHint()+'</p>'+row(b('musicHint','Share this hint'))+
  '<h3>Lantern quest</h3><p class="small" id="guideLanternHint">'+lanternHint()+'</p>'+row(b('lanternHint','Share this clue'))+
  '<h3>Briarwood</h3><p class="small" id="guideBriarHint">'+esc(briarHint())+'</p>'+row(b('briarHint','Share this Briarwood clue'))+
  '<h3>Tell a story</h3><textarea id="narrate" rows="2" maxlength="160" placeholder="A twig snaps in the woods…">'+esc(state.gmNote)+'</textarea>'+
  row(b('guide','Show everyone','primary'),b('clear','Clear'))+
  '<h3>Wild encounters</h3>'+small('Place a creature close to you. Each explorer can make friends with it once.')+
  '<div class="trail">'+world.species.map((v,i)=>b('spawn:'+i,img(i,false,30)+v[0])).join('')+'</div>'+
  '<h3>Duel difficulty</h3>'+row(...[5,10].map(n=>b('level:'+n,n+' dots',n===state.level?'gold':'choice')))+
  row(b('grant','Give berries'),b('restart','Replay story')))
 }
}
function refreshPeople(){
 if(!$('peopleList'))return
 change($('peopleList'),state.players.map(q=>'<div class="unit">'+img(q.skin,true,46)+'<div>'+esc(q.name)+
  (q.id===0?' · Guide':'')+'<small>'+esc(mapName(q.map))+' · '+(q.online?'Online':'Away')+' · '+species(q.lead)+'</small></div>'+
  (q.online&&q.id!==state.me?b('follow:'+q.id,'Find','minor'):'')+'</div>').join(''))
}
async function action(raw,control={}){
 const [doit,v]=raw.split(':')
 if(doit==='referenceShelf')return openReferenceShelf()
 if(doit.startsWith('ref')&&modal==='reference')return referenceAction(doit,v)
 if(busy&&doit!=='close'&&doit!=='sound'&&!walking)return
 if(doit==='read')return readAloud()
 if(doit==='readFriend'&&modal==='heart')return readFriend(v)
 if(doit==='close')return closeSheet()
 if(doit==='atlas')return showAtlas(v,atlasRegion)
 if(doit==='regionAtlas')return showAtlas('region',v)
 if(doit==='cancelRoute'){stop();renderAtlas();return}
 if(doit==='setTrack'){
  localStorage.setItem(trackingKey(),v)
  hud();return openPanel(modal)
 }
 if(doit==='helpSol')return quest()
 if(doit==='readTicket')return readTicket()
 if((doit==='boardFerry'||doit==='crossRoad')&&pendingBoard){
  const {o,continuing,local}=pendingBoard
  closeSheet()
  return useDoor(o,continuing,local)
 }
 if(doit==='skipCrossing')return endCrossing()
 if(doit==='boatHelp')return dialog('boatHelp','Sol’s lantern note',note('“Two of five lamps already glow.”')+
  para('Ask your explorer to count the dark lamps in the hut.')+
  (state.me===0?row(b('shareLights','Share with the party','primary')):''))
 if(doit==='shareLights')return act({cmd:'guide',text:'Two of five lamps already glow. Count the dark lamps.'})
 if(doit==='briarTrack'){closeSheet();return go(anywhere(briarStop()))}
 if(doit==='briarHint')return act({cmd:'guide',text:briarHint()})
 if(doit.startsWith('bri')&&modal==='briarwood')return briarAction(doit,v)
 if(doit==='lanternHint')return act({cmd:'guide',text:lanternHint()})
 if(doit==='refreshLantern')return openLantern(byId(lanternContext.id))
 if(doit==='lantern')return submitLantern(v)
 if(doit==='checkLamps')return submitLantern(extraLights.size)
 if(['lamp','undoLamp','resetLamps'].includes(doit)){
  if(doit==='resetLamps')extraLights.clear()
  else if(doit==='undoLamp')extraLights.delete(Array.from(extraLights).at(-1))
  else if(+v>=2&&+v<=4){
   if(extraLights.has(+v))extraLights.delete(+v);else extraLights.add(+v)
   tone(520+35*(+v))
  }
  $('hint').textContent=''
  return updateLamps()
 }
 if(doit==='sound'){
  enabled=!enabled
  localStorage.setItem(sessionName+':sound',enabled?'on':'off')
  if(enabled){unlockAudio();tone()}
  else if(audio)audio.suspend().catch(()=>{})
  return hud()
 }
 if(doit==='zoomin'||doit==='zoomout'){zoom=Math.max(-2,Math.min(3,zoom+(doit==='zoomin'?1:-1)));return resize()}
 if(doit==='interact')return interact()
 if(doit==='visit')return visit(byId(v))
 if(doit==='musicHint')return act({cmd:'guide',text:musicHint()})
 if(doit==='band')return playBand()
 if(doit==='practiceSplit')return checkSplit(+v)
 if(doit==='side')return submitSide(v)
 if(doit==='instrument'){
  tone({drum:165,bell:784,shaker:420}[v],v==='bell'?.3:.14)
  if([3,4].includes(sideStage))return submitSide('play')
  $('hint').textContent={drum:'Thump!',bell:'Ding!',shaker:'Shake, shake!'}[v]
  return
 }
 if(doit==='workTap'||doit==='workReset'||doit==='workDemo'||doit==='workFinish')return workshopAction(doit)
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
 if(['go','track','follow','toMap'].includes(doit)){
  closeSheet()
  if(doit==='track'&&!trackedPoint())return openPanel('map')
  if(doit==='toMap'){
   const [x,y]=world.maps[v].entry??world.spawns[state.me]
   return go({map:v,x,y,label:mapName(v)},false)
  }
  if(doit==='follow')return go(state.players[+v],false,+v)
  return go(doit==='go'?anywhere(v):trackedPoint())
 }
 if(doit==='logout')return act({cmd:'logout'})
 if(doit==='lead'){
  if(me().lead===+v&&modal==='heart')return
  if(await act({cmd:'partner',s:+v})){if(modal!=='heart')closeSheet();toast(species(+v)+' is following you!')}
  return
 }
 if(doit==='tap'||doit==='undo'){
  if(doit==='undo')beats=0
  else if(beats<5){beats++;tone(360+beats*90)}
  return quest()
 }
 if(['ring','quest','boat'].includes(doit)){
  let r=await act({cmd:'quest',step:modalStep,...modalLocal,id:world.quests[modalStep][2],answer:doit==='ring'?beats:doit==='boat'?+v:v})
  if(r&&!r.hint){closeSheet();tone(880)}
  return
 }
 if(doit==='buy'||doit==='start'){
  let r=await act({cmd:'visit',...modalLocal,id:doit==='buy'?'shop':v,answer:doit==='buy'?+v:null})
  if(r&&!r.hint&&!me().battle)closeSheet()
  return
 }
 if(doit==='friendTalk'||doit==='friendBack')return battle(doit==='friendTalk')
 if(doit==='hit'||doit==='duel'||doit==='friendly'){
  if(!me().battle||!control.turn)return
  const choice=doit==='hit'?'tap':doit==='friendly'?'talk':v
  let r=await act({cmd:'duel',choice,answer:doit==='friendly'?v:+v,
   token:control.turn,id:control.id,mode:control.mode,round:+control.round})
  if(!r||r.hint)return
  if(!me().battle){
   closeSheet()
   if(r.friend!==undefined){tone(980);dialog('reward','A new friendship!',img(r.friend,false,106)+para(species(r.friend)+' is your friend. You earned 3 coins!')+row(b('lead:'+r.friend,'Walk together','primary'),b('close','Keep exploring')))}
  }else{tone(600);if(r.die)toast('You rolled a '+r.die+'!')}
  return
 }
 if(doit==='restart'||doit==='gather')return dialog('confirm',doit==='restart'?'Replay the story?':'Gather at camp?',para(doit==='restart'?'Everyone returns to camp. Reset the quests and encounters. Everyone keeps their friends, medals, supplies, stamps and Lanternfen and Briarwood progress.':'All explorers return to camp. Open duels will end.')+row(b('confirm:'+doit,'Confirm','gold'),b('gm','Cancel')))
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
 if(btn&&state)action(btn.dataset.do,btn.dataset)
})
window.speechSynthesis?.addEventListener('voiceschanged',()=>{
 if(modal==='heart')refreshFieldGuide()
})
async function init(){
 $('startupHelp').hidden=true
 $('error').textContent=''
 $('first').textContent='Starting the trail…'
 try{
  const response=await fetch('./api.php?world=1',{cache:'no-store'}).catch(()=>null)
  const data=await response?.json().catch(()=>null)
  if(!response?.ok||!data?.maps){
   $('first').textContent='Could not load the valley'
   $('error').textContent=typeof data?.error==='string'?data.error:'Open the game through XAMPP and try again.'
   $('startupHelp').hidden=false
   return
  }
  world=data
  reader();selectMap(world.outdoors);options();mode(!world.started);$('enter').disabled=false
  requestAnimationFrame(frame)
  if(key)await poll()
  let polling=false
  setInterval(async()=>{if(polling)return;polling=true;try{await poll()}finally{polling=false}},180)
 }catch(e){
  $('first').textContent='Could not load the valley'
  $('error').textContent='The game could not start. Check the host setup.'
  $('startupHelp').hidden=false
  console.error(e)
 }
}
$('startupRetry').addEventListener('click',init)
init()
