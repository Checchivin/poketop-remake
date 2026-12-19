const briarTitle='The village that walked away'
const briarHints=[
 'Follow Foxglove Lane and find Pella.',
 'Read the pressed leaf in the Seed Library or on Pella’s doorstep.',
 'Find the plant with a bell-shaped flower on Fernbell Trail.',
 'Match the stump prints with the stream prints.',
 'Find Pella’s boots and call to the Root Choir.',
 'Choose where the walking village will go.',
 'Find Pella and try the living arch back to Mossbank.'
]
const briarHint=()=>briarHints[state.briarwood.stage]
const briarStop=()=>{
 if(!state.discoveries.briarwood)return 'foxglove_sign'
 if(state.briarwood.stage===1&&map.id==='library')return 'pressed_leaf'
 return ['pella','pella_leaf','bell_flower','tracks_stream','root_choir','root_choir','pella'][state.briarwood.stage]
}
const pathNames={stream:'Stay by the stream',seasons:'Walk with the seasons'}
const endingNotes={
 stream:'A root bridge crosses the stream. The seed stall has flowers all year.',
 seasons:'Roof lanterns mark the procession. A traveling seed cart waits in Mossbank.'
}
function briarJournal(){
 const s=state.briarwood
 return '<h3>'+briarTitle+'</h3>'+para(briarHint())+
  (s.stage>=1?small('🔔 Pella lent the party her little bell.'):'')+
  (s.stage>=2?note('🍃 “Find the bell flower.”'):'')+
  (s.stage>=3?note('👣 “Follow the path with more prints.”'):'')+
  (s.stage>=4?small('The stream has two more prints than the stump path.'):'')+
  (s.stamp?note('✦ Briarwood stamp · '+esc(s.chooser)+' chose '+pathNames[s.choice]+'.')+small(endingNotes[s.choice]):'')+
  row(b('briarTrack',s.stamp?'Visit Pella':'Follow the Briarwood clue'))
}
const petals={leaf:['🍃','Leaf',392],sun:['✷','Sun',523],bell:['🔔','Bell',659]}
const groveSong=()=>world.regions.briarwood.song
let briarContext=null,briarAttempts=null,forestTimers=[]
const trailTracks=()=>world.maps.ferntrail.objects.filter(o=>o.kind==='briar_tracks')
function petalPicture(p,lit=false){
 const [mark,name]=petals[p]
 return '<span class="forestPetal '+p+(lit?' lit':'')+'" data-petal="'+p+'">'+mark+' '+name+'</span>'
}
function callPanel(lesson=false){
 return '<div id="forestPetals" class="forestPetals" aria-label="Three petals">'+groveSong().map(p=>petalPicture(p)).join('')+'</div>'+
 row(b('briCall','Ring the bell','gold'),lesson?b('briSongHelp','Show the order'):'')+
 (lesson?'<p id="forestSequence" class="small" aria-live="polite">Tap the petals in order.</p>'+
  row(...groveSong().slice().reverse().map(p=>b('briPetal:'+p,petals[p][0]+' '+petals[p][1])),
   b('briSongReset','Reset'),b('briSongCheck','Try my call','primary')):'')
}
function playForestCall(){
 forestTimers.forEach(clearTimeout)
 forestTimers=[]
 const panel=$('forestPetals')
 if(!panel)return
 const setLit=(number)=>{
  if($('forestPetals')!==panel)return
  const petal=panel.children[number]
  if(!petal)return
  petal.classList.add('lit')
  tone(petals[petal.dataset.petal][2],.2)
 }
 for(const item of panel.children)item.classList.remove('lit')
 for(let i=0;i<groveSong().length;i++)forestTimers.push(setTimeout(()=>setLit(i),i*345))
 if($('forestSequence'))$('forestSequence').textContent='The bell calls '+groveSong().map(p=>petals[p][1]).join(', ')+'.'
}
function trackIcons(track,paired){
 const size=track.trail==='stream'?'smallTrack':'largeTrack'
 return '<div class="trackPrints '+size+'">'+track.prints.map((_,i)=>
  '<span class="trackPrint'+(i<paired?' paired':'')+'">'+
  '<i aria-hidden="true"></i><span>'+String(i+1)+'</span></span>').join('')+'</div>'
}
function renderTracks(){
 const {path,number,pairs}=briarAttempts
 change($('trackSample'),trailTracks().map(track=>'<div class="trackLine"><strong>'+esc(track.label)+'</strong>'+trackIcons(track,pairs)+'</div>').join(''))
 change($('trackQuestion'),note(path?'How many more?':'Which path has more?')+
  row(b('briPath:stump','Stump path',path==='stump'?'gold':'choice'),b('briPath:stream','Stream path',path==='stream'?'gold':'choice'))+
  (path?row(...[1,2,3,4].map(n=>b('briNumber:'+n,String(n),n===number?'gold':'choice'))):''))
 $('trackPairs').textContent=pairs?pairs+' matched pairs. Count the prints without a partner.':'Pair a large print with a small print.'
 $('checkTracks').disabled=!path||number===null
}
function briarDialog(title,html){dialog('briarwood',title,html+'<div id="briarUpdate" role="status"></div>')}
function openBriar(o){
 if(!o||dist(me(),o)>1)return
 const stage=state.briarwood.stage
 briarAttempts={path:null,number:null,pairs:0,song:[],choice:null}
 let html=''
 switch(o.kind){
 case 'briar_sign':
 case 'letter':
  html=note(o.kind==='letter'?'Scout Mae’s letter · Foxglove Lane is open. Follow the bells west.':'“Foxglove. Follow the bells.”')+
   (state.briarwood.stamp?para('Pella has her boots and the grove’s living arch is open.'):para('Beyond the west trees, Pella is looking for her house.'))+
   row(b('briRoad','Find Foxglove Lane','primary'))
  break
 case 'briar_pella':
  html=stage===0?para('“My house went for a walk. My boots are still inside!”')+
    note('“Take my little bell. It calls to the trees.”')+row(b('briAct:help','Take Pella’s bell','primary')):
   stage===6?para(state.briarwood.choice==='stream'?
    '“My boots are back! We’ll stay by the stream. Come see the flowers!”':
    '“My boots are back! Look for our lanterns when the village walks.”')+note('“Did you hear the echo from Coppercrags?”'):
    para('“Follow our bell. It always finds the trees.”')+small(briarHint())
  if(stage>0)html+=callPanel()
  break
 case 'briar_stall':
  html=para('Play the grove’s three-note call. The petals show each note.')+
   (o.id==='seed_stall'&&state.briarwood.choice==='stream'?note('The flower baskets bloom all year.'):
    o.id==='briar_cart'?note('Pella sent seeds to Mossbank with the traveling village.'):'')+callPanel()
  break
 case 'briar_leaf':
  html=note('🍃 “Find the bell flower.”')+
   (stage===1?row(b('briAct:read','Save this clue','primary')):small(stage===0?'Pella may know what the leaf is for.':briarHint()))
  break
 case 'briar_plant':
  html=para(({bell:'🔔 Its petals hang like a little bell.',spear:'It has a tall stem with buds pointing up.',fern:'Its leaves curl like a sleeping snail.'})[o.plant])+
   (stage===2?row(b('briAct:inspect','Inspect this plant','primary')):
    o.plant==='bell'&&stage>2?note('“Follow the path with more prints.”'):small(briarHint()))
  break
 case 'briar_tracks':
  html=stage===3||stage===6?
   '<div id="trackSample"></div><p id="trackPairs" class="small" aria-live="polite"></p>'+
    row(b('briPair','Pair two prints'),b('briTrackReset','Reset'),b('briTrackHint','Hint'))+
    '<div id="trackQuestion"></div><button type="button" id="checkTracks" class="primary" data-do="briTrackCheck">Check</button>':
   para(stage<3?briarHint():'The stream prints lead to the grove.')
  break
 case 'briar_house':
  html=para(stage===6?'The porch is tidy. Pella is wearing her boots again.':'Two little boots sit by the door. This is Pella’s house!')+
   row(b('go:root_choir','Meet the Root Choir','primary'))
  break
 case 'briar_choir':
  html=para('“We carried the homes here to keep the nesting birds safe.”')
  if(stage<4)html+=note(briarHint())+row(b('go:'+briarStop(),'Follow the clue','primary'))
  else if(stage===5)html+=note('“Pella can have her boots. Where should the village go?”')+
   row(b('briChoice:stream',pathNames.stream,'gold'),b('briChoice:seasons',pathNames.seasons,'gold'))+
   '<div id="briarChoicePreview" role="status"></div>'
  else html+=(stage===6?note(esc(state.briarwood.chooser)+' chose '+pathNames[state.briarwood.choice]+'.')+
   small(endingNotes[state.briarwood.choice]):note('Call to the trees. Ring the bell, or tap the three petals in order.'))+
   callPanel(true)
  break
 case 'briar_echo':
  html=para(stage===6?'A faint bell echoes from Coppercrags. Pella tucks a seed into her pocket.':briarHint())
  break
 default: html=para(esc(o.text))
 }
 briarDialog(o.label,html)
 briarContext={o,stage,actor:modalLocal}
 if($('trackSample'))renderTracks()
}
async function submitBriar(answer,path=null){
 const c=briarContext
 if(!c)return
 const result=await act({cmd:'briarwood',id:c.o.id,stage:c.stage,answer,path,...c.actor})
 if(!result||result.hint||modal!=='briarwood')return
 if(answer==='rumor'){
  closeSheet()
  return go(anywhere('foxglove_lane'))
 }
 if(state.briarwood.stage!==c.stage||result.ending){
  openBriar(c.o)
  if(answer==='help')playForestCall()
 }else{
  briarContext.actor=actor()
  if(result.message)$('hint').textContent=result.message
 }
}
function briarAction(doit,v){
 if(doit==='briAct')return submitBriar(v)
 if(doit==='briRoad')return submitBriar('rumor')
 if(doit==='briCall'){
  playForestCall()
  if(briarContext.o.kind==='briar_choir'&&briarContext.stage===4){
   const shown=$('forestPetals')
   setTimeout(()=>{if(modal==='briarwood'&&$('forestPetals')===shown)submitBriar('bell')},810)
  }
  return
 }
 if(doit==='briSongHelp')return playForestCall()
 if(doit==='briSongCheck')return submitBriar(briarAttempts.song.slice())
 if(doit==='briPetal'||doit==='briSongReset'){
  if(doit==='briSongReset')briarAttempts.song=[]
  else if(briarAttempts.song.length<3){
   briarAttempts.song.push(v)
   tone(petals[v][2],.16)
  }
  $('forestSequence').textContent=briarAttempts.song.length?
   'Your call · '+briarAttempts.song.map(p=>petals[p][1]).join(', '):'Tap the petals in order.'
  return
 }
 if(doit==='briChoice'){
  briarAttempts.choice=v
  change($('briarChoicePreview'),note(endingNotes[v])+row(b('briConfirm','Confirm '+pathNames[v],'primary')))
  return
 }
 if(doit==='briConfirm'&&briarAttempts.choice)return submitBriar(briarAttempts.choice)
 if(doit==='briReopen')return openBriar(briarContext.o)
 if(doit==='briTrackCheck')return submitBriar(briarAttempts.number,briarAttempts.path)
 if(doit==='briTrackHint'){$('hint').textContent='Match a big print with a little print. Count the prints left over.';return}
 if(doit==='briPath')briarAttempts.path=v
 if(doit==='briNumber')briarAttempts.number=+v
 if(doit==='briPair')briarAttempts.pairs=Math.min(briarAttempts.pairs+1,...trailTracks().map(track=>track.prints.length))
 if(doit==='briTrackReset')Object.assign(briarAttempts,{path:null,number:null,pairs:0})
 if($('trackSample'))renderTracks()
}
function announceBriarwood(old){
 if(old.briarwood.stage!==state.briarwood.stage){
  if($('briarUpdate'))change($('briarUpdate'),small('The party has a new clue. '+briarHint())+row(b('briReopen','See the latest clue','minor')))
  if(!old.briarwood.stamp&&state.briarwood.stamp){
   briarArchAt=performance.now()
   tone(659,.24)
   toast('✦ Briarwood stamp · The living arch is open!')
  }
 }
 if($('briarJournal'))change($('briarJournal'),briarJournal())
 if($('guideBriarHint'))$('guideBriarHint').textContent=briarHint()
}
