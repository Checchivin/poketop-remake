const lanternTitle='The lanterns with no names'
const lanternHints=[
 'A boat waits by the river. Ask Boatman Sol about his ticket.',
 'Find Nella at the far landing. Look for the sign by the net.',
 'Go to the Lamp Keeper’s Hut. Two lamps are lit. Count the dark ones.',
 'Choose where the spare lantern will shine.',
 'The way home is bright. Visit Scout Lodge to read a new letter.'
]
const lanternHint=()=>lanternHints[state.lantern.stage]
const lanternStop=()=>['ferry','net_sign','lamps','lamps','briar_letter'][state.lantern.stage]
const dedicationName=()=>state.lantern.dedication==='nest'?'snail nest':'night boat'
let lanternContext,extraLights=new Set(),stampTimer
function lanternJournal(){
 const l=state.lantern
 return '<h3>'+lanternTitle+'</h3>'+para(lanternHint())+
  (state.discoveries.ticket?note('Bell Ferry ticket · '+(state.discoveries.reedcross?'Reedcross.':'A blank where the name should be.')+
    ' “Read the sign by the net.”'):'')+
  (l.namedBy?small(esc(l.namedBy)+' found Reedcross.'):'')+
  (l.litBy?small(esc(l.litBy)+' lit three more lamps.'):'')+
  (l.stamp?note('✦ Lanternfen stamp · '+esc(l.chooser)+' chose the '+dedicationName()+'. The lantern path is open.'):'')+
  row(b('go:'+lanternStop(),l.stage===4?'Read the lodge letter':'Follow the lantern clue'))
}
function solDialog(){
 const greeting=state.lantern.dedication==='boat'?'“Look at our night boat. Its light can guide anyone home!”':
  state.discoveries.reedcross?'“The Bell Ferry is ready for Reedcross!”':'“The name is gone. Can you help me find it?”'
 dialog('sol','Boatman Sol',para(greeting)+row(state.step===4?b('helpSol','Help Sol','primary'):'',
  b('readTicket','Read the ticket'),b('go:bell_ferry','Ride the ferry')))
}
async function readTicket(){
 const result=await act({cmd:'lantern',id:'ferry',answer:'ticket',...modalLocal})
 if(!result||modal!=='sol')return
 dialog('lantern','Bell Ferry ticket',note('Mossbank → '+(state.discoveries.reedcross?'Reedcross':'________'))+
  para('A smudge hides the name. Nella will know where to look.')+row(b('go:bell_ferry','Walk to the ferry','primary')))
}
function openLantern(o){
 const l=state.lantern
 let content
 if(o.kind==='letter'){
  content=note('Dear explorers, the trees of Briarwood moved while we slept. Yesterday’s lane is standing in a different place today.')+
   para('Look for the foxgloves when the road opens. — Scout Mae')
 }else if(o.kind==='nella'){
  content=para(state.discoveries.reedcross?'“Welcome to Reedcross! We can say our name again.”':'“Read the sign by the net.”')+
   small('The nets hang on a frame near the dock.')+row(b('go:'+lanternStop(),'Follow the clue','primary'))
 }else if(o.kind==='marsh_sign'){
  content=note('The '+o.label.toLowerCase()+' reads “'+esc(o.word)+'”.')+
   (l.stage===1?row(b('lantern:read','Choose this sign','gold')):small(lanternHint()))
 }else if(o.kind==='iona'){
  content=para('“Five lights will help boats find the shore.”')+row(b('go:lamps','Count the lanterns','primary'))
 }else if(o.kind==='nest'){
  content=para(l.dedication==='nest'?'“Tiny glowing tracks! The snails found the light.”':'A platform keeps the little snail nests above the water.')
 }else if(l.stage<2){
  content=para('“The lamp hooks are ready. First, help Nella read the sign by the net.”')+row(b('go:'+lanternStop(),'Follow the clue','primary'))
 }else if(l.stage===3){
  content=note('“Five lights shine. We have one spare lantern.”')+para('Where should it glow?')+
   row(b('lantern:nest','✦ The snail nest','gold'),b('lantern:boat','⚓ The night boat','gold'))
 }else{
  extraLights=new Set()
  content=(l.stamp?note('✦ Lanternfen stamp · '+esc(l.chooser)+' lit the '+dedicationName()+'.'): '')+
   para('“Two of the five lanterns already glow. How many more will light the way?”')+
   '<div id="lampsPuzzle" class="lampPuzzle"></div><p id="lampCount" class="small" aria-live="polite"></p>'+
   row(b('undoLamp','Undo'),b('resetLamps','Reset'),b('checkLamps','Check the lights','primary'))
 }
 dialog('lantern',o.label,content+'<div id="lanternUpdate" role="status"></div>')
 lanternContext={id:o.id,stage:l.stage,local:modalLocal}
 if($('lampsPuzzle'))updateLamps()
}
function updateLamps(){
 const panel=$('lampsPuzzle')
 if(!panel.children.length){
  panel.innerHTML=[0,1,2,3,4].map(i=>'<button type="button" class="lamp" data-do="lamp:'+i+'"'+
   (i<2?' disabled':'')+'><span aria-hidden="true">✦</span>'+(i+1)+'</button>').join('')
 }
 Array.from(panel.children).forEach((button,i)=>{
  const on=i<2||extraLights.has(i)
  button.classList.toggle('lit',on)
  button.setAttribute('aria-pressed',String(on))
  button.setAttribute('aria-label','Lantern '+(i+1)+' · '+(on?'lit':'unlit'))
 })
 $('lampCount').textContent='2 already lit + '+extraLights.size+' from you = '+(2+extraLights.size)+' of 5'
}
async function submitLantern(answer){
 const {id,stage,local}=lanternContext
 const result=await act({cmd:'lantern',id,stage,answer,...local})
 if(!result||result.hint||modal!=='lantern')return
 if(stage===4){
  $('hint').textContent=result.message
  lanternContext.local=actor()
 }else if(stage===1){
  const o=byId(id)
  if(o)openLantern(o)
 }else if(stage===2||stage===3){
  const o=byId('lamps')
  if(o)openLantern(o)
 }
}
function lanternChanged(old){
 if(!old.lantern.stamp&&state.lantern.stamp){
  clearTimeout(stampTimer)
  $('stampNotice').textContent='✦ Lanternfen stamp · The '+dedicationName()+' is glowing!'
  $('stampNotice').hidden=false
  stampTimer=setTimeout(()=>$('stampNotice').hidden=true,3600)
  tone(587,.19)
  setTimeout(()=>tone(784,.3),145)
 }
 if($('lanternUpdate')&&old.lantern.stage!==state.lantern.stage){
  change($('lanternUpdate'),note('The party found a new clue. '+lanternHint())+
   (byId(lanternContext?.id)?row(b('refreshLantern','See what changed')):''))
 }
 if($('guideLanternHint'))$('guideLanternHint').textContent=lanternHint()
}
function friendDetails(i){
 const c=world.catalog[i],p=me()
 const known=p.team.includes(i),first=p.firstMeetings[c.key],stop=first?.stop&&anywhere(first.stop)
 const habitat=c.discovery&&!state.discoveries[c.discovery]?(c.hiddenHabitat||'Across the water'):c.habitat
 const place=first&&world.maps[first.map]?mapName(first.map):'a previous stop'
 let history='Already a friend'
 if(first?.kind==='starter')history='Chose this friend at camp.'
 if(first?.kind==='wild')history='Befriended at '+place+'.'
 if(first?.kind==='gift')history=first.late?'Joined your team when you joined the table. This was a gift from '+(stop?.label||place)+'.':
  'Party gift from '+(stop?.label||place)+'.'
 return {known,name:known?species(i):'Unknown companion',type:known?world.species[i][1]:'',
  habitat,fact:known?world.species[i][2]:c.hint,history,following:p.lead===i}
}
function fieldGuide(){
 return '<div class="fieldGuide">'+world.catalog.map((c,i)=>'<article class="friendCard" data-friend="'+esc(c.key)+'">'+
  img(i,false,56)+'<div><h3 data-friend-name></h3><small data-friend-type></small><small data-habitat></small>'+
  '<p data-friend-fact></p><small data-friend-history></small><div class="friendActions">'+
  b('lead:'+i,'','minor')+b('readFriend:'+c.key,icon('sound')+' Read with me','minor')+
  '</div></div></article>').join('')+'</div>'
}
function refreshFieldGuide(){
 const cards=$('sheet').querySelectorAll('[data-friend]')
 const voice=Boolean(reader())
 const title='Friends · '+me().team.length+' / '+world.species.length
 if($('heading').textContent!==title)$('heading').textContent=title
 cards.forEach((card,i)=>{
  const data=friendDetails(i),marker=JSON.stringify([data,voice])
  if(card._last===marker)return
  card._last=marker
  card.classList.toggle('unknown',!data.known)
  for(const [attr,value] of Object.entries({
   'friend-name':data.name,'friend-type':data.type,'habitat':data.habitat,
   'friend-fact':data.fact,'friend-history':data.known?data.history:''
  })){
   const el=card.querySelector('[data-'+attr+']')
   if(el.textContent!==value)el.textContent=value
   el.hidden=!value
  }
  const follow=card.querySelector('[data-do^="lead:"]')
  const label=data.following?'Walking with you':'Walk with '+data.name
  if(follow.textContent!==label)follow.textContent=label
  follow.hidden=!data.known
  follow.setAttribute('aria-pressed',String(data.following))
  const read=card.querySelector('[data-do^="readFriend:"]')
  read.hidden=!data.known||!voice
  read.setAttribute('aria-label','Read with me · '+data.name)
 })
}
function readFriend(key){
 const index=world.catalog.findIndex(c=>c.key===key)
 if(index<0||!me().team.includes(index))return
 const {name,type,habitat,fact,history}=friendDetails(index)
 speakLocal([name,type,fact,habitat,history].join('. '))
}
