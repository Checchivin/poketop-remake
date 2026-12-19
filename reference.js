/* Guide-only UI. The game poll and its busy flag never wait on the shelf. */
let shelf=null

function shelfFriends(){
 return world.catalog.map((c,i)=>({key:c.key,index:i})).filter(c=>me().team.includes(c.index))
}
function shelfCancel(){
 const pending=shelf?.pending
 if(!pending)return
 shelf.pending=null
 pending.controller.abort()
}
function dismissReferenceShelf(){
 shelfCancel()
 shelf=null
}
function openReferenceShelf(){
 if(state.me!==0)return
 dismissReferenceShelf()
 shelf={online:false,available:false,loaded:false,saved:{},friend:world.catalog[me().lead].key,
  preview:null,group:'red-blue',status:'Opening the local shelf…',confirm:null,question:null,pending:null}
 dialog('reference','Reference shelf',
  '<div class="referenceTools">'+
  '<p class="small">An explicit lookup sends the selected number to PokéAPI from the host computer. Saved comparisons stay on this computer.</p>'+
  '<div class="referenceSetting"><strong id="refOnline">Online lookups are off.</strong>'+
  b('refToggle','Turn on online lookups','minor')+'</div></div>'+
  '<div class="referenceColumns"><section aria-labelledby="refLocalHeading"><h3 id="refLocalHeading">Bellwater friend</h3>'+
  '<label for="refFriend">Choose a friend</label><select id="refFriend"></select><div id="refLocal"></div>'+
  row(b('refQuestion','Try a question','minor'))+'<div id="refQuestion" aria-live="polite"></div></section>'+
  '<section aria-labelledby="refRemoteHeading"><h3 id="refRemoteHeading">PokéAPI reference</h3>'+
  '<form id="refForm"><label for="refNumber">Reference number (1–151)</label>'+
  '<div class="refInput"><input id="refNumber" type="text" inputmode="numeric" maxlength="16" autocomplete="off">'+
  '<button type="submit" class="primary">Look up</button></div></form>'+
  '<p class="small" id="refStatus" role="status"></p>'+
  '<div class="referenceTabs" id="refTabs" aria-label="Move version" hidden>'+
  '<button type="button" data-do="refGroup:red-blue">Red/Blue</button>'+
  '<button type="button" data-do="refGroup:yellow">Yellow</button></div>'+
  '<div id="refSaved"></div><div id="refPreview"></div></section></div>'+
  '<div id="refConfirm" role="region" aria-label="Confirm reference change"></div>'+
  '<footer class="referenceFooter">'+b('refBack','Back to Guide desk','minor')+
  b('refClear','Clear all references','minor')+b('refRetry','Retry local shelf','minor')+'</footer>')
 $('sheet').querySelector('.close').focus({preventScroll:true})
 loadReferenceShelf()
}

function loadReferenceShelf(){
 return shelfRequest({cmd:'status'},data=>{
  const known=shelfFriends()
  const savedKey=known.find(c=>Object.hasOwn(data.saved,c.key))?.key
  if(!shelf.loaded&&savedKey)shelf.friend=savedKey
  applyReferenceSettings(data)
  shelf.status=''
 })
}
function applyReferenceSettings(data){
 shelf.online=data.online
 shelf.available=data.available
 shelf.saved=data.saved
 shelf.loaded=true
}
async function shelfRequest(body,accept){
 const current=shelf
 if(!current||current.pending||state.me!==0)return
 const pending={controller:new AbortController(),cmd:body.cmd,key}
 current.pending=pending
 const timer=setTimeout(()=>pending.controller.abort(),9500)
 if(body.cmd==='lookup'||body.cmd==='refresh')current.status='Looking up reference '+body.number+'…'
 renderReferenceShelf()
 try{
  const response=await fetch('./references.php',{
   method:'POST',headers:{'Content-Type':'application/json','X-Player':pending.key},
   body:JSON.stringify(body),signal:pending.controller.signal
  })
  const data=await response.json()
  if(shelf!==current||current.pending!==pending||pending.key!==key||modal!=='reference')return
  if(!response.ok)throw new Error(data.error||'The reference shelf is unavailable. Try again.')
  accept(data)
 }catch(error){
  if(shelf!==current||current.pending!==pending||pending.key!==key||modal!=='reference')return
  current.status=error.name==='AbortError'?'The reference request timed out. Try again or view a saved copy.':
   error instanceof TypeError||error instanceof SyntaxError?'Could not reach the reference shelf. Try again.':error.message
 }finally{
  clearTimeout(timer)
  if(shelf===current&&current.pending===pending){
   current.pending=null
   renderReferenceShelf()
  }
 }
}

function referenceRecord(record,title,id){
 const moves=record.groups[shelf.group]
 return '<section class="referenceRecord" aria-labelledby="'+id+'"><h4 id="'+id+'">'+title+'</h4>'+
  '<div class="referenceName"><span>#'+esc(record.id)+'</span> '+esc(record.name)+'</div>'+
  '<p class="small">PokéAPI v'+esc(record.apiVersion)+' · Retrieved '+esc(record.retrievedAt.replace('T',' ').replace('Z',' UTC'))+'</p>'+
  '<p class="small refSource">'+esc(record.source)+'</p>'+
  (moves.length?'<table><thead><tr><th scope="col">Level</th><th scope="col">Move</th></tr></thead><tbody>'+
   moves.map(m=>'<tr><td>'+esc(m.level)+'</td><td>'+esc(m.move)+'</td></tr>').join('')+'</tbody></table>':
   small('No level-up moves reported for this version.'))+'</section>'
}
function renderReferenceShelf(){
 if(!shelf||modal!=='reference')return
 const s=shelf,options=shelfFriends(),saved=Object.hasOwn(s.saved,s.friend)?s.saved[s.friend]:null
 const i=options.find(x=>x.key===s.friend)?.index
 const looking=s.pending&&['lookup','refresh'].includes(s.pending.cmd)
 const locked=Boolean(s.pending&&!looking)
 const friend=$('refFriend'),number=$('refNumber')
 change(friend,options.map(c=>'<option value="'+esc(c.key)+'">'+esc(species(c.index))+
  (Object.hasOwn(s.saved,c.key)?' · saved':'')+'</option>').join(''))
 if(friend.value!==s.friend)friend.value=s.friend
 friend.disabled=locked
 number.disabled=locked
 $('refForm').querySelector('button').disabled=Boolean(s.pending)||!s.loaded
 $('refOnline').textContent=s.online?'Online lookups are on.':'Online lookups are off.'
 const toggle=$('sheet').querySelector('[data-do="refToggle"]')
 toggle.textContent=s.online?'Turn off online lookups':'Turn on online lookups'
 toggle.disabled=locked||!s.loaded||!s.online&&!s.available
 $('refStatus').textContent=s.status||(!s.available&&s.loaded?'PHP cURL is unavailable. Cached previews and saved copies still open.':'')
 $('refTabs').hidden=!saved&&!s.preview
 for(const button of $('refTabs').querySelectorAll('button')){
  button.setAttribute('aria-pressed',String(button.dataset.do==='refGroup:'+s.group))
 }
 if(i!==undefined){
  const {name,type,habitat,fact,history}=friendDetails(i)
  change($('refLocal'),'<div class="referenceFriend">'+img(i,false,58)+'<div><strong>'+esc(name)+'</strong>'+
   small(esc(type)+' · '+esc(habitat))+'</div></div>'+para(esc(fact))+small(esc(history)))
 }
 change($('refSaved'),saved?referenceRecord(saved,'Saved comparison','refSavedTitle')+
  row(s.online&&s.available?b('refRefresh:'+saved.id,'Refresh from PokéAPI','minor'):'',
   b('refRemove','Remove saved comparison','minor')):small('No saved comparison for this friend.'))
 change($('refPreview'),s.preview?referenceRecord(s.preview.record,s.cached?'Cached preview':'New preview','refPreviewTitle')+
  row(b('refSave','Save comparison','primary'),
   s.online&&s.available&&saved?.id!==s.preview.record.id?b('refRefresh:'+s.preview.record.id,'Refresh from PokéAPI','minor'):'',
   saved?b('refViewSaved','View saved copy','minor'):''):
  saved&&s.status?row(b('refViewSaved','View saved copy','minor')):'')
 for(const button of $('sheet').querySelectorAll('[data-do^="refRefresh:"],[data-do="refSave"],[data-do="refRemove"]')){
  button.disabled=Boolean(s.pending)||Boolean(s.confirm)
 }
 $('sheet').querySelector('[data-do="refClear"]').disabled=locked||!s.loaded
 $('sheet').querySelector('[data-do="refRetry"]').hidden=s.loaded||Boolean(s.pending)
 const count=me().team.length,total=world.catalog.length,remaining=Math.max(0,total-count)
 change($('refQuestion'),s.question?
  note('You have '+count+' '+(count===1?'friend':'friends')+' out of '+total+'. How many are still hiding?')+
  (s.question==='answer'?para(remaining===0?'None are hiding. You found every Bellwater friend!':remaining+' '+(remaining===1?'friend is':'friends are')+' still hiding.')+
   (remaining>0?small(total+' − '+count+' = '+remaining):''):row(b('refAnswer','Reveal the answer','minor'))):'')
 change($('refConfirm'),s.confirm?note(esc(s.confirm.text))+
  row(b('refConfirm','Confirm','gold'),b('refCancel','Cancel')):'')
}
function shelfLookup(refresh=false,fromSaved=null){
 const numberInput=$('refNumber')
 const raw=fromSaved===null?numberInput.value.trim():String(fromSaved)
 if(!/^[0-9]{1,3}$/.test(raw)||+raw<1||+raw>151){
  shelf.status='Enter a whole reference number from 1 to 151.'
  numberInput.setAttribute('aria-invalid','true')
  numberInput.focus()
  return renderReferenceShelf()
 }
 numberInput.value=raw
 numberInput.removeAttribute('aria-invalid')
 shelf.confirm=null
 return shelfRequest({cmd:refresh?'refresh':'lookup',number:+raw},data=>{
  shelf.preview=data.preview
  shelf.cached=data.cached
  shelf.status=data.preview?(data.cached?'Loaded the local preview.':'Retrieved from PokéAPI.'):
   'No local preview for that number. Turn on online lookups or open a saved copy.'
 })
}
function referenceAction(action,value){
 if(!shelf||state.me!==0)return
 const s=shelf
 if(action==='refBack'){
  openPanel('gm')
  $('sheet').querySelector('[data-do="referenceShelf"]').focus({preventScroll:true})
  return
 }
 if(action==='refGroup'){
  s.group=value
 }else if(action==='refViewSaved'){
  $('refSavedTitle')?.scrollIntoView({block:'nearest'})
  return
 }else if(action==='refQuestion'||action==='refAnswer'){
  s.question=action==='refQuestion'?'ask':'answer'
 }else if(action==='refToggle'){
  const online=!s.online
  shelfCancel()
  s.confirm=null
  return shelfRequest({cmd:'online',value:online},data=>{
   applyReferenceSettings(data)
   s.status=online?'Online lookups enabled. Choose a number and select Look up.':'Online lookups are off. Saved comparisons are still here.'
  })
 }else if(action==='refRetry'){
  return loadReferenceShelf()
 }else if(action==='refRefresh'){
  return shelfLookup(true,+value)
 }else if(action==='refSave'&&s.preview){
  const r=s.preview.record,friend=s.friend
  const name=species(world.catalog.findIndex(c=>c.key===friend))
  s.confirm={request:{cmd:'save',friend,preview:s.preview.token},
   text:'Save PokéAPI #'+r.id+' '+r.name+' from '+r.retrievedAt.replace('T',' ').replace('Z',' UTC')+' beside '+name+'?'+
    (Object.hasOwn(s.saved,friend)?' This replaces the saved comparison for '+name+'.':'')}
 }else if(action==='refRemove'){
  const name=species(world.catalog.findIndex(c=>c.key===s.friend))
  s.confirm={request:{cmd:'remove',friend:s.friend},text:'Remove the saved comparison for '+name+'? Cached previews will still be available.'}
 }else if(action==='refClear'){
  s.confirm={request:{cmd:'clear'},text:'Clear every cached preview and saved comparison on this host, and turn online lookups off? The game save is separate.'}
 }else if(action==='refCancel'){
  s.confirm=null
 }else if(action==='refConfirm'&&s.confirm){
  const {request}=s.confirm
  if(request.cmd==='clear')shelfCancel()
  s.confirm=null
  return shelfRequest(request,data=>{
   applyReferenceSettings(data)
   if(request.cmd==='clear')s.preview=null
   if(request.cmd==='save')s.preview=null
   s.status={save:'Comparison saved.',remove:'Saved comparison removed.',clear:'References cleared. Online lookups are off.'}[request.cmd]
  })
 }
 renderReferenceShelf()
 if(s.confirm&&['refSave','refRemove','refClear'].includes(action)){
  const confirm=$('refConfirm').querySelector('[data-do="refConfirm"]')
  confirm?.focus()
 }
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='refForm'||!shelf)return
 event.preventDefault()
 if(!shelf.pending&&shelf.loaded)shelfLookup()
})
document.addEventListener('input',event=>{
 if(event.target.id!=='refNumber'||!shelf)return
 shelfCancel()
 shelf.preview=null
 shelf.confirm=null
 shelf.status=''
 event.target.removeAttribute('aria-invalid')
 renderReferenceShelf()
})
document.addEventListener('change',event=>{
 if(event.target.id!=='refFriend'||!shelf)return
 shelfCancel()
 shelf.friend=event.target.value
 shelf.confirm=null
 shelf.status=''
 renderReferenceShelf()
})
