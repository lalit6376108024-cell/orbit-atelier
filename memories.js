'use strict'
const $=id=>document.getElementById(id)
const samples=[
 {title:'The first light',note:'Tea on the terrace before the house wakes up.',src:'room-0.webp'},
 {title:'A page of my own',note:'Today I tried to draw the same leaf three ways.',src:'room-1.webp'},
 {title:'An evening together',note:'The stories we told after the fire settled.',src:'room-2.webp'}
]
let db,items=[],filter='All',editing=null,urls=[]
function connect(){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('OrbitAtelier.Room2',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('moments',{keyPath:'id'})
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(req.error)
 })
}
function run(op,value){
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('moments',op==='getAll'?'readonly':'readwrite')
 const store=tx.objectStore('moments'),req=op==='getAll'?store.getAll():store[op](value)
 tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)
 })
}
const type=m=>m.src?'Sample':m.file?m.file.type.startsWith('video/')?'Films':'Photos':'Notes'
function day(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}
function label(m){return m.src?'Example memory':new Date(m.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+' · '+({Photos:'Photo',Films:'Film',Notes:'Note'}[type(m)])}
function node(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
function media(m,full=false){
 if(!m.file&&!m.src)return node('p',m.note.slice(0,92))
 const el=node(type(m)==='Films'?'video':'img')
 if(el.tagName==='VIDEO'){el.playsInline=true;el.controls=full;el.muted=!full;el.preload='metadata'}
 else el.alt=m.title
 if(m.src)el.src=m.src
 else{const u=URL.createObjectURL(m.file);urls.push(u);el.src=u}
 return el
}
function render(){
 const grid=$('cards');grid.replaceChildren();urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 const q=$('query').value.trim().toLowerCase()
 $('count').textContent=String(items.length)
 const list=items.filter(m=>(filter==='All'||type(m)===filter||filter==='Favourites'&&m.fav)&&(m.title+' '+m.note+' '+m.date).toLowerCase().includes(q))
 list.sort((a,b)=>(b.date.localeCompare(a.date)||b.created-a.created)*($('sort').value==='new'?1:-1))
 if(!items.length&&filter==='All'&&!q)list.push(...samples)
 if(!list.length)grid.append(node('p','No matching memories yet. Try another filter or add a memory.','empty'))
 for(const m of list){
 const card=node('article','','card'),b=node('button','','open'),thumb=node('div','','thumb'),info=node('div','','copy')
 thumb.append(media(m));info.append(node('div',label(m),'label'),node('h3',m.title));b.append(thumb,info);b.onclick=()=>read(m);card.append(b)
 if(!m.src){const star=node('button',m.fav?'♥':'♡','fav');star.setAttribute('aria-label','Favourite '+m.title);star.setAttribute('aria-pressed',!!m.fav)
 star.onclick=async()=>{try{await run('put',{...m,fav:!m.fav});await reload()}catch{report('Unable to save this favourite.')}};card.append(star)}
 grid.append(card)
 }
}
function report(t){$('status').textContent=t}
async function reload(){items=await run('getAll');render()}
function read(m){
 $('stamp').textContent=label(m);$('name').textContent=m.title;$('caption').textContent=m.note;$('visual').replaceChildren()
 if(m.src||m.file)$('visual').append(media(m,true))
 for(const k of ['del','export'])$(k).hidden=!!m.src
 $('edit').textContent=m.src?'Add my own':'Edit'
 $('edit').onclick=()=>{$('reader').close();edit(m.src?null:m)}
 $('export').onclick=()=>{const a=node('a');a.download=m.file?.name||'Orbit-memory.txt';a.href=URL.createObjectURL(m.file||new Blob([[m.title,m.date,m.note].join('\n')],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
 $('del').onclick=async()=>{if(!confirm('Delete this memory from this browser?'))return
 try{await run('delete',m.id);$('reader').close();await reload();report('Memory deleted.')}catch{report('Delete failed. Please retry.')}}
 $('reader').showModal()
}
$('reader').onclose=()=>{$('visual').replaceChildren();render()}
function edit(m=null){
 editing=m;$('memory').reset();$('heading').textContent=m?'Edit memory':'Add a memory'
 $('title').value=m?.title||'';$('date').value=m?.date||day();$('note').value=m?.note||''
 $('error').textContent=m?.file?'Your existing media stays unless you pick a replacement.':''
 $('editor').showModal()
}
$('create').onclick=()=>edit()
$('memory').onsubmit=async e=>{
 e.preventDefault()
 const file=$('clip').files[0]||editing?.file||null
 const title=$('title').value.trim(),note=$('note').value.trim()
 if(!db)return $('error').textContent='Browser storage is unavailable. Enable site storage and reload.'
 if(!title||(!note&&!file))return $('error').textContent='Add a title and a note, photo or film.'
 if(file&&(!['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'].includes(file.type)||file.size>100000000))return $('error').textContent='Choose a supported photo or film under 100 MB.'
 $('save').disabled=true
 try{
 await run('put',{id:editing?.id||crypto.randomUUID(),created:editing?.created||Date.now(),title,note,file,date:$('date').value,fav:editing?.fav||false})
 $('editor').close();$('query').value='';$('filters').firstElementChild.click();await reload()
 report('Saved in this browser. Keep a separate copy of your original.')
 }catch{$('error').textContent='Unable to save. Check available storage or try a smaller file.'}
 finally{$('save').disabled=false}
}
document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('filters').onclick=e=>{if(e.target.tagName!=='BUTTON')return;filter=e.target.textContent;for(const b of $('filters').children)b.setAttribute('aria-pressed',e.target===b);render()}
$('query').oninput=$('sort').onchange=render
$('guide').onclick=()=>{
 const t='Welcome to Lalit Choudhary’s Orbit Atelier. Choose Add a memory to keep a photo, film or note in this browser. Open Trend studio to turn your moments into stories.'
 if(!window.speechSynthesis)return report(t)
 const text=$('guide').querySelector('span')
 if(speechSynthesis.speaking){speechSynthesis.cancel();text.textContent='Aalam guide';return}
 const u=new SpeechSynthesisUtterance(t);u.lang='en-IN';u.rate=.94;text.textContent='Stop guide'
 u.onend=()=>text.textContent='Aalam guide';u.onerror=()=>{u.onend();report(t)}
 speechSynthesis.speak(u)
}
connect().then(d=>{db=d;return reload()}).catch(()=>{render();report('Browser storage unavailable. You can still explore the samples.')})

