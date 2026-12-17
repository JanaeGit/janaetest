export const page=`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Appointments | Tropic West Health</title>
<style>body{font:15px/1.5 system-ui;color:#173731;background:#f4f5f1;margin:3vw}section,details{padding:18px;background:white;border-radius:12px;margin:16px 0;overflow:auto}button,input,select,a{font:inherit;padding:8px;border:1px solid #bacac5;border-radius:6px;margin:4px;color:inherit;background:white}button,summary{cursor:pointer}button:hover,.primary{background:#12574e;color:white}th,td{text-align:left;padding:10px;border-bottom:1px solid #ddd;vertical-align:top}table{border-collapse:collapse;width:100%}td{white-space:pre-wrap;overflow-wrap:anywhere;min-width:95px}summary,h1{font-weight:650}#msg{position:sticky;top:0;color:#943612;background:#fff6e5}label{display:inline-block}a{float:right}</style>
TROPIC WEST HEALTH · STAFF
<h1>Appointments</h1><div id=who></div>
<p>Eastern time · One-hour visits · Enter Practice Fusion appointments manually.</p>
<label>From <input type=date id=from></label><label>Through <input type=date id=to></label><button class=primary id=refresh>View schedule</button>
<div role=status id=msg></div>
<section><h2>Booking calendar</h2><button id=prev>←</button><input type=month aria-label=Month id=month><button id=next>→</button><button id=show>View month</button>
<p>Select a date to see its bookings and set a full-day block below. Adjust the start and end for partial days or longer ranges.</p><div id=grid style="min-width:660px;display:grid;grid-template-columns:repeat(7,1fr)"></div></section>
<section><h2>Patient bookings</h2><input id=search type=search placeholder="Search patient, contact, service or status" style="width:85%"><button id=all>All dates in range</button><div id=focus></div><div id=visits></div><div id=log></div></section>
<details open><summary>Calendar blocks</summary>
<p>For whole days, end at midnight on the following day. Ranges block all intervening hours.</p>
<label>Start <input id=start type=datetime-local></label><label>End <input id=end type=datetime-local></label>
<select aria-label=Reason id=reason><option>Practice Fusion</option><option>Out of office</option></select><button id=add class=primary>Block time</button><div id=blocks></div></details>
<details><summary>Weekly scheduling settings</summary><p>Enter whole hours from 0 to 24. Equal hours close the day. Existing visits remain scheduled.</p><div id=hours></div></details>
<script nonce="REPLACE">
const $=id=>document.getElementById(id),el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n}
const btn=(title,fn)=>{const n=el('button',title);n.onclick=fn;return n}
const field=(type,value,title)=>{const n=el('input');n.type=type;n.value=value;n.setAttribute('aria-label',title);return n}
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date())
$('from').value=today;$('to').value=new Date(Date.parse(today)+30*86400000).toISOString().slice(0,10)
$('start').value=today+'T00:00';$('end').value=new Date(Date.parse(today)+86400000).toISOString().slice(0,10)+'T00:00'
let selected=''
$('month').value=today.slice(0,7)
function month(delta){
 if(!$('month').value)return
 const d=new Date($('month').value+'-01T00:00Z')
 d.setUTCMonth(d.getUTCMonth()+delta)
 $('month').value=d.toISOString().slice(0,7)
 $('from').value=$('month').value+'-01'
 d.setUTCMonth(d.getUTCMonth()+1,0)
 $('to').value=d.toISOString().slice(0,10)
 refresh()
}
$('prev').onclick=()=>month(-1);$('next').onclick=()=>month(1);$('show').onclick=()=>month(0)
$('search').oninput=()=>data&&render()
$('all').onclick=()=>{selected='';if(data)render()}
function calendar(){
 const grid=$('grid')
 for(const name of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(el('strong',name))
 for(let i=Date.parse($('from').value);i<=Date.parse($('to').value);i+=86400000){
 const d=new Date(i),date=d.toISOString().slice(0,10),end=new Date(i+86400000).toISOString().slice(0,10)
 const cell=btn(date.slice(5),()=>{selected=date;$('start').value=date+'T00:00';$('end').value=end+'T00:00';render();$('focus').scrollIntoView()})
 cell.style.cssText='grid-column:'+(d.getUTCDay()+1)+';min-height:75px;font-size:13px;text-align:left;margin:1px'
 const h=data.hours[d.getUTCDay()]
 if(h.opens===h.closes)cell.append(el('div','Closed'))
 for(const v of data.visits)if(v.date===date&&v.status!=='cancelled')cell.append(el('div',v.time+' · Visit'))
 for(const b of data.blocks)if(b.starts<end+'T00:00'&&b.ends>date+'T00:00'){
 const note=el('div',(b.starts.slice(0,10)===date?b.starts.slice(11):'00:00')+'–'+(b.ends.slice(0,10)===date?b.ends.slice(11):'24:00')+' '+b.reason)
 note.style.background='#ffe8bd';note.style.color='#533916';cell.append(note)}
 grid.append(cell)
 }
}
let data,sort='date',direction=1,epoch=0
async function api(body){
 const raw=JSON.stringify(body)
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),v=>v.toString(16).padStart(2,'0')).join('')
 const options={method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'}}
 const grant=await fetch(location.pathname,{...options,body:JSON.stringify({digest})})
 if(!grant.ok)throw Error('Please sign in again.')
 const proof=await grant.json()
 const r=await fetch('https://tropic-west-booking.garinejanae.workers.dev/staff',{...options,credentials:'omit',body:JSON.stringify({raw,proof})})
 const result=await r.json();if(!r.ok)throw Error(result.error||'Sign in again.');return result
}
function clear(){data=null;for(const id of ['visits','log','blocks','hours','grid','focus'])$(id).replaceChildren()}
async function refresh(body){
 const ticket=++epoch;clear();$('msg').textContent='Working…'
 try{
 if(body)await api(body)
 const result=await api({action:'list',from:$('from').value,to:$('to').value})
 if(ticket!==epoch)return
 data=result;selected='';calendar();$('who').textContent=data.actor.split(' / ')[0];render()
 for(const b of data.blocks){
 const row=el('p',b.starts.replace('T',' ')+' → '+b.ends.replace('T',' ')+' · '+b.reason)
 row.append(btn('Remove',()=>confirm('Release this block?')&&refresh({action:'remove',id:b.id})));$('blocks').append(row)}
 for(const h of data.hours){
 const row=el('div',['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][h.day])
 const a=field('number',h.opens,'Opens'),z=field('number',h.closes,'Closes')
 row.append(a,' to ',z,btn('Save',()=>a.value&&z.value&&refresh({action:'hours',day:h.day,opens:+a.value,closes:+z.value})));$('hours').append(row)}
 $('msg').textContent=body?'Saved.':''
 }catch(e){$('msg').textContent=e.message+' Refresh the schedule to verify.'}
}
const labels={confirmed:'Confirmed',completed:'Completed / Showed Up','no-show':'No-Show',rescheduled:'Rescheduled',cancelled:'Cancelled'}
function render(){
 $('focus').textContent=selected
 $('log').replaceChildren()
 const query=$('search').value.trim().toLowerCase()
 const table=el('table'),head=table.insertRow()
 const keys=['date','time','name','service','email','phone','notes','status']
 for(const k of keys){const th=el('th');th.append(btn(k.toUpperCase()+(sort===k?(direction===1?' ↑':' ↓'):''),()=>{direction=sort===k?-direction:1;sort=k;render()}));head.append(th)}
 for(const v of data.visits.sort((a,b)=>direction*(a[sort].localeCompare(b[sort])||a.time.localeCompare(b.time)))){
 if((selected&&v.date!==selected)||![...keys.map(k=>v[k]),labels[v.status]].join(' ').toLowerCase().includes(query))continue
 const row=table.insertRow()
 for(const k of keys.slice(0,-1))row.insertCell().textContent=v[k]
 const cell=row.insertCell(),select=el('select'),d=field('date',v.date,'New date'),t=field('time',v.time,'New time')
 select.setAttribute('aria-label','Visit status')
 for(const [key,label] of Object.entries(labels))select.add(new Option(label,key))
 select.value=v.status;select.onchange=()=>{d.hidden=t.hidden=select.value!=='rescheduled'};select.onchange()
 if(v.pending)cell.append('Confirmation pending')
 else {
 const staff=el('select');staff.setAttribute('aria-label','Changed by')
 staff.add(new Option('Changed by…',''));for(const name of ['Janae','Monica'])staff.add(new Option(name,name))
 cell.append(select,d,t,staff,btn('Save',()=>!staff.value?alert('Select your name before saving.'):confirm('Save '+labels[select.value]+'? No automatic change email will be sent.')&&refresh({action:'status',staff:staff.value,id:v.id,revision:v.revision,status:select.value,date:d.value,time:t.value})))
 }
 cell.append(btn('History',async()=>{
 const ticket=epoch
 try{const events=await api({action:'history',id:v.id});if(ticket!==epoch)return
 const log=$('log');log.replaceChildren(el('h3',v.name+' · History (UTC)'))
 for(const e of events)log.append(el('p',e.stamp+' · '+e.actor+' · '+(labels[e.status]||e.status)+' · '+e.day+' '+e.slot))
 log.scrollIntoView()}catch{$('msg').textContent='History unavailable. Refresh to retry.'}}))
 }
 $('visits').replaceChildren(table.rows.length>1?table:el('p','No matching appointments.'))
}
$('refresh').onclick=()=>refresh()
$('add').onclick=()=>refresh({action:'block',starts:$('start').value,ends:$('end').value,reason:$('reason').value})
window.onpagehide=()=>{epoch++;clear()}
window.onpageshow=()=>month(0)
</script></html>`